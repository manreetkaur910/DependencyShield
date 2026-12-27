
import test from "node:test";
import assert from "node:assert/strict";

import { scanDependencies } from "../services/osvService.js";

const dependencies = [{ name: "lodash", version: "4.17.20" }];
const batchResponse = (results) => ({
  ok: true,
  json: async () => ({ results }),
});

test("scans exact npm versions and skips unresolved versions", async () => {
  const mockFetch = async (url) => {
    if (url.includes("/querybatch")) {
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              vulns: [{ id: "GHSA-test-1234-5678" }],
            },
          ],
        }),
      };
    }

    return {
      ok: true,
      json: async () => ({
        id: "GHSA-test-1234-5678",
        summary: "Test vulnerability",
        affected: [],
        references: [],
      }),
    };
  };

  const dependencies = [
    {
      name: "lodash",
      version: "4.17.20",
      versionSpec: null,
      isDirect: true,
    },
    {
      name: "express",
      version: null,
      versionSpec: "^4.17.0",
      isDirect: true,
    },
  ];

  const result = await scanDependencies(
    dependencies,
    mockFetch
  );

  assert.equal(result.totalDependencies, 2);
  assert.equal(result.scannedDependencies, 1);
  assert.equal(result.skippedDependencies, 1);
  assert.equal(result.vulnerableDependencies, 1);
  assert.equal(result.totalVulnerabilities, 1);

  assert.equal(
    result.results[0].vulnerabilities[0].id,
    "GHSA-test-1234-5678"
  );
});

test("reports OSV network failures and timeouts without returning scan results", async () => {
  const networkFailure = async () => {
    throw new Error("connection reset");
  };
  const timeout = async () => {
    const error = new Error("request aborted");
    error.name = "TimeoutError";
    throw error;
  };

  await assert.rejects(
    scanDependencies(dependencies, networkFailure),
    /OSV API network request failed: connection reset/
  );
  await assert.rejects(
    scanDependencies(dependencies, timeout),
    /OSV API request timed out: request aborted/
  );
});

test("rejects malformed batch envelopes and vulnerability entries", async () => {
  for (const response of [
    { ok: true, json: async () => null },
    batchResponse([null]),
    batchResponse([{ vulns: {} }]),
    batchResponse([{ vulns: [{ id: "" }] }]),
  ]) {
    await assert.rejects(
      scanDependencies(dependencies, async () => response),
      /Unexpected/
    );
  }
});

test("rejects malformed vulnerability detail instead of formatting it", async () => {
  const mockFetch = async (url) => {
    if (url.includes("/querybatch")) {
      return batchResponse([{ vulns: [{ id: "GHSA-test-1234-5678" }] }]);
    }

    return {
      ok: true,
      json: async () => ({
        id: "GHSA-test-1234-5678",
        affected: [{ ranges: [{ events: "not-an-array" }] }],
      }),
    };
  };

  await assert.rejects(
    scanDependencies(dependencies, mockFetch),
    /Unexpected affected packages data from OSV API/
  );
});

test("rejects invalid JSON returned by OSV", async () => {
  await assert.rejects(
    scanDependencies(dependencies, async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
    })),
    /Invalid JSON response from OSV API/
  );
});
