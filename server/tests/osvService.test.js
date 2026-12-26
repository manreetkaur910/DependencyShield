
import test from "node:test";
import assert from "node:assert/strict";

import { scanDependencies } from "../services/osvService.js";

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
