
const OSV_BATCH_URL = "https://api.osv.dev/v1/querybatch";
const OSV_VULNERABILITY_URL = "https://api.osv.dev/v1/vulns";

const BATCH_SIZE = 1000;
const DETAIL_CONCURRENCY = 6;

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

const postJSON = async (url, body, fetchImpl) => {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(
      `OSV API error: ${response.status} ${response.statusText}`
    );
  }

  return response.json();
};

const getVulnerabilityDetails = async (id, fetchImpl) => {
  const response = await fetchImpl(
    `${OSV_VULNERABILITY_URL}/${encodeURIComponent(id)}`,
    {
      method: "GET",
      signal: AbortSignal.timeout(20000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Failed to retrieve vulnerability ${id}: ${response.status}`
    );
  }

  return response.json();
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

    if (
      !Array.isArray(response.results) ||
      response.results.length !== batch.length
    ) {
      throw new Error("Unexpected response from OSV batch API");
    }

    response.results.forEach((result, index) => {
      queryResults.push({
        dependency: batch[index],
        vulnerabilityIds: (result.vulns || []).map(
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
    (id) => getVulnerabilityDetails(id, fetchImpl)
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
