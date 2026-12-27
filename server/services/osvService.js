
const OSV_BATCH_URL = "https://api.osv.dev/v1/querybatch";
const OSV_VULNERABILITY_URL = "https://api.osv.dev/v1/vulns";

const BATCH_SIZE = 1000;
const DETAIL_CONCURRENCY = 6;

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const validateOptionalArray = (value, field, validateItem) => {
  if (value == null) {
    return;
  }

  if (!Array.isArray(value) || !value.every(validateItem)) {
    throw new Error(`Unexpected ${field} data from OSV API`);
  }
};

const validateVulnerability = (vulnerability, expectedId) => {
  if (
    !isRecord(vulnerability) ||
    vulnerability.id !== expectedId
  ) {
    throw new Error("Unexpected vulnerability detail from OSV API");
  }

  for (const field of ["summary", "details", "published", "modified"]) {
    if (vulnerability[field] != null &&
        typeof vulnerability[field] !== "string") {
      throw new Error(`Unexpected vulnerability ${field} from OSV API`);
    }
  }

  if (vulnerability.database_specific != null &&
      !isRecord(vulnerability.database_specific)) {
    throw new Error("Unexpected vulnerability database_specific from OSV API");
  }

  if (vulnerability.database_specific?.severity != null &&
      typeof vulnerability.database_specific.severity !== "string") {
    throw new Error("Unexpected vulnerability severity from OSV API");
  }

  validateOptionalArray(
    vulnerability.aliases,
    "vulnerability aliases",
    (alias) => typeof alias === "string"
  );
  validateOptionalArray(
    vulnerability.severity,
    "vulnerability severity",
    isRecord
  );
  validateOptionalArray(
    vulnerability.references,
    "vulnerability references",
    (reference) => isRecord(reference) &&
      typeof reference.url === "string"
  );
  validateOptionalArray(
    vulnerability.affected,
    "affected packages",
    (affected) => {
      if (!isRecord(affected)) {
        return false;
      }

      if (affected.package != null && !isRecord(affected.package)) {
        return false;
      }

      if (affected.package &&
          ["name", "ecosystem"].some((field) =>
            affected.package[field] != null &&
            typeof affected.package[field] !== "string"
          )) {
        return false;
      }

      if (affected.versions != null &&
          (!Array.isArray(affected.versions) ||
            !affected.versions.every((version) =>
              typeof version === "string"
            ))) {
        return false;
      }

      return affected.ranges == null ||
        (Array.isArray(affected.ranges) &&
          affected.ranges.every((range) =>
            isRecord(range) &&
            (range.type == null || typeof range.type === "string") &&
            (range.events == null ||
              (Array.isArray(range.events) &&
                range.events.every((event) =>
                  isRecord(event) &&
                  (event.fixed == null ||
                    typeof event.fixed === "string")
                )))
          ));
    }
  );
};

const chunkArray = (items, size) => {
  const chunks = [];

  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }

  return chunks;
};

const extractFixedVersions = (vulnerability) => {
  const fixedVersions = new Set();

  for (const affected of vulnerability.affected || []) {
    for (const range of affected.ranges || []) {
      for (const event of range.events || []) {
        if (event.fixed) {
          fixedVersions.add(event.fixed);
        }
      }
    }
  }

  return [...fixedVersions];
};

const extractAffectedRanges = (vulnerability) => {
  return (vulnerability.affected || []).map((affected) => ({
    package: affected.package?.name || null,
    ecosystem: affected.package?.ecosystem || null,
    ranges: (affected.ranges || []).map((range) => ({
      type: range.type,
      events: range.events || [],
    })),
    versions: affected.versions || [],
  }));
};

const formatVulnerability = (vulnerability) => ({
  id: vulnerability.id,
  summary: vulnerability.summary || "No summary available",
  details: vulnerability.details || "",
  aliases: vulnerability.aliases || [],
  severity: vulnerability.database_specific?.severity || "UNKNOWN",
  severityScores: vulnerability.severity || [],
  affectedRanges: extractAffectedRanges(vulnerability),
  fixedVersions: extractFixedVersions(vulnerability),
  references: (vulnerability.references || []).map(
    (reference) => reference.url
  ),
  published: vulnerability.published || null,
  modified: vulnerability.modified || null,
  source: "OSV.dev",
});

const requestJSON = async (url, options, fetchImpl) => {
  let response;

  try {
    response = await fetchImpl(url, options);
  } catch (error) {
    const reason = error?.name === "TimeoutError" ||
      error?.name === "AbortError"
      ? "request timed out"
      : "network request failed";
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`OSV API ${reason}: ${message}`);
  }

  if (!isRecord(response) || typeof response.ok !== "boolean" ||
      typeof response.json !== "function") {
    throw new Error("Unexpected HTTP response from OSV API");
  }

  if (!response.ok) {
    throw new Error(
      `OSV API error: ${response.status} ${response.statusText}`
    );
  }

  try {
    return await response.json();
  } catch (error) {
    throw new Error(`Invalid JSON response from OSV API: ${error.message}`);
  }
};

const postJSON = async (url, body, fetchImpl) => {
  return requestJSON(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  }, fetchImpl);
};

const getVulnerabilityDetails = async (id, fetchImpl) => {
  return requestJSON(
    `${OSV_VULNERABILITY_URL}/${encodeURIComponent(id)}`,
    {
      method: "GET",
      signal: AbortSignal.timeout(20000),
    },
    fetchImpl
  );
};

const mapWithConcurrency = async (items, limit, callback) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (true) {
        const index = nextIndex++;

        if (index >= items.length) {
          break;
        }

        results[index] = await callback(items[index]);
      }
    }
  );

  await Promise.all(workers);

  return results;
};

export const scanDependencies = async (
  dependencies,
  fetchImpl = fetch
) => {
  if (!Array.isArray(dependencies)) {
    throw new Error("Dependencies must be an array");
  }

  const scannable = dependencies.filter(
    (dependency) =>
      dependency.name &&
      typeof dependency.version === "string" &&
      dependency.version.trim()
  );

  const skipped = dependencies
    .filter(
      (dependency) =>
        !dependency.name ||
        typeof dependency.version !== "string" ||
        !dependency.version.trim()
    )
    .map((dependency) => ({
      name: dependency.name || "Unknown package",
      versionSpec: dependency.versionSpec || null,
      reason: "Exact installed version is unavailable",
    }));

  // Avoid querying the same package/version more than once.
  const uniqueDependencies = [
    ...new Map(
      scannable.map((dependency) => [
        `${dependency.name}@${dependency.version}`,
        dependency,
      ])
    ).values(),
  ];

  const queryResults = [];

  const batches = chunkArray(uniqueDependencies, BATCH_SIZE);

  for (const batch of batches) {
    const queries = batch.map((dependency) => ({
      package: {
        name: dependency.name,
        ecosystem: "npm",
      },
      version: dependency.version,
    }));

    const response = await postJSON(
      OSV_BATCH_URL,
      { queries },
      fetchImpl
    );

    if (!isRecord(response) || !Array.isArray(response.results) ||
        response.results.length !== batch.length) {
      throw new Error("Unexpected response from OSV batch API");
    }

    response.results.forEach((result, index) => {
      if (!isRecord(result)) {
        throw new Error("Unexpected result from OSV batch API");
      }

      const vulnerabilities = result.vulns ?? [];
      if (!Array.isArray(vulnerabilities) ||
          !vulnerabilities.every((vulnerability) =>
            isRecord(vulnerability) &&
            typeof vulnerability.id === "string" &&
            vulnerability.id.trim().length > 0
          )) {
        throw new Error("Unexpected vulnerability list from OSV batch API");
      }

      queryResults.push({
        dependency: batch[index],
        vulnerabilityIds: vulnerabilities.map(
          (vulnerability) => vulnerability.id
        ),
      });
    });
  }

  const vulnerabilityIds = [
    ...new Set(
      queryResults.flatMap((result) => result.vulnerabilityIds)
    ),
  ];

  const vulnerabilityDetails = await mapWithConcurrency(
    vulnerabilityIds,
    DETAIL_CONCURRENCY,
    async (id) => {
      const vulnerability = await getVulnerabilityDetails(id, fetchImpl);
      validateVulnerability(vulnerability, id);
      return vulnerability;
    }
  );

  const vulnerabilityMap = new Map(
    vulnerabilityDetails.map((vulnerability) => [
      vulnerability.id,
      formatVulnerability(vulnerability),
    ])
  );

  const results = queryResults.map((result) => ({
    ...result.dependency,
    vulnerabilities: result.vulnerabilityIds.map(
      (id) => vulnerabilityMap.get(id)
    ).filter(Boolean),
  }));

  const vulnerableDependencies = results.filter(
    (dependency) => dependency.vulnerabilities.length > 0
  );

  const totalVulnerabilities = results.reduce(
    (total, dependency) =>
      total + dependency.vulnerabilities.length,
    0
  );

  return {
    ecosystem: "npm",
    totalDependencies: dependencies.length,
    scannedDependencies: results.length,
    skippedDependencies: skipped.length,
    vulnerableDependencies: vulnerableDependencies.length,
    totalVulnerabilities,
    cleanDependencies:
      results.length - vulnerableDependencies.length,
    results,
    skipped,
    scannedAt: new Date().toISOString(),
    source: "OSV.dev",
  };
};
