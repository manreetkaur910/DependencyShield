import test from "node:test";
import assert from "node:assert/strict";

import Project from "../models/Project.js";
import Scan from "../models/Scan.js";
import { runProjectScan } from "../controllers/scanController.js";

const projectId = "64b000000000000000000001";

const withScanMocks = (t, { fetchImpl, create }) => {
  const originalFindById = Project.findById;
  const originalCreate = Scan.create;
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;

  Project.findById = async () => ({ _id: projectId });
  Scan.create = create;
  globalThis.fetch = fetchImpl;
  console.error = () => {};

  t.after(() => {
    Project.findById = originalFindById;
    Scan.create = originalCreate;
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  });
};

const makeResponse = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const manifest = {
  name: "duplicate-app",
  dependencies: {
    lodash: "4.17.20",
  },
};

const lockfile = {
  lockfileVersion: 3,
  packages: {
    "": { name: "duplicate-app" },
    "node_modules/lodash": { version: "4.17.20" },
    "node_modules/other/node_modules/lodash": { version: "4.17.20" },
  },
};

test("persists totals consistent with deduplicated scan history", async (t) => {
  let savedScan;
  withScanMocks(t, {
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ results: [{ vulns: [] }] }),
    }),
    create: async (scan) => {
      savedScan = scan;
      return scan;
    },
  });

  const response = makeResponse();
  await runProjectScan(
    {
      params: { projectId },
      body: { manifest, lockfile },
    },
    response
  );

  assert.equal(response.statusCode, 201);
  assert.deepEqual(Object.keys(response.body), [
    "success",
    "message",
    "data",
  ]);
  assert.equal(savedScan.totalDependencies, 1);
  assert.equal(savedScan.scannedDependencies, 1);
  assert.equal(savedScan.skippedDependencies, 0);
  assert.equal(savedScan.results.length, 1);
});

test("preserves the 502 response and does not save a failed scan", async (t) => {
  let scanSaved = false;
  withScanMocks(t, {
    fetchImpl: async () => {
      throw new Error("OSV unavailable");
    },
    create: async () => {
      scanSaved = true;
    },
  });

  const response = makeResponse();
  await runProjectScan(
    {
      params: { projectId },
      body: { manifest, lockfile },
    },
    response
  );

  assert.equal(response.statusCode, 502);
  assert.deepEqual(response.body, {
    success: false,
    message: "Dependency scan failed. Please try again.",
  });
  assert.equal(scanSaved, false);
});
