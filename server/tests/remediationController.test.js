import test from "node:test";
import assert from "node:assert/strict";

import Scan from "../models/Scan.js";
import { updateRemediationStatus } from "../controllers/remediationController.js";

const projectId = "64b000000000000000000001";
const scanId = "64b000000000000000000002";
const packageName = "lodash";
const vulnerabilityId = "GHSA-test-1234-5678";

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

const withScanMock = (t, scan) => {
  const originalFindOne = Scan.findOne;
  const originalConsoleError = console.error;

  Scan.findOne = async () => scan;
  console.error = () => {};

  t.after(() => {
    Scan.findOne = originalFindOne;
    console.error = originalConsoleError;
  });
};

const makeRequest = () => ({
  params: { projectId, scanId },
  body: { packageName, vulnerabilityId, status: "in_progress" },
});

test("updates matching vulnerabilities in later duplicate-package rows", async (t) => {
  const firstOccurrence = { id: vulnerabilityId, remediationStatus: "open" };
  const secondOccurrence = { id: vulnerabilityId, remediationStatus: "open" };
  const otherVulnerability = { id: "GHSA-other", remediationStatus: "open" };
  let saveCount = 0;
  const scan = {
    results: [
      {
        name: packageName,
        vulnerabilities: [otherVulnerability],
      },
      {
        name: packageName,
        vulnerabilities: [firstOccurrence],
      },
      {
        name: packageName,
        vulnerabilities: [secondOccurrence],
      },
    ],
    save: async () => {
      saveCount += 1;
    },
  };
  withScanMock(t, scan);

  const response = makeResponse();
  await updateRemediationStatus(makeRequest(), response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    success: true,
    message: "Remediation status updated successfully",
    data: {
      packageName,
      vulnerabilityId,
      remediationStatus: "in_progress",
    },
  });
  assert.equal(firstOccurrence.remediationStatus, "in_progress");
  assert.equal(secondOccurrence.remediationStatus, "in_progress");
  assert.equal(otherVulnerability.remediationStatus, "open");
  assert.equal(saveCount, 1);
});

test("preserves the 404 response when no duplicate row has the vulnerability", async (t) => {
  let saveCount = 0;
  withScanMock(t, {
    results: [
      { name: packageName, vulnerabilities: [{ id: "GHSA-other" }] },
      { name: packageName, vulnerabilities: [] },
    ],
    save: async () => {
      saveCount += 1;
    },
  });

  const response = makeResponse();
  await updateRemediationStatus(makeRequest(), response);

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.body, {
    success: false,
    message: "Vulnerability not found",
  });
  assert.equal(saveCount, 0);
});

test("preserves the 500 response when saving the remediation status fails", async (t) => {
  withScanMock(t, {
    results: [
      { name: packageName, vulnerabilities: [{ id: vulnerabilityId }] },
    ],
    save: async () => {
      throw new Error("database unavailable");
    },
  });

  const response = makeResponse();
  await updateRemediationStatus(makeRequest(), response);

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, {
    success: false,
    message: "Failed to update remediation status",
  });
});
