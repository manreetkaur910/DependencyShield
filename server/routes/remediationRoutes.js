
import express from "express";
import { updateRemediationStatus } from "../controllers/remediationController.js";

const router = express.Router();

router.patch(
  "/:projectId/scans/:scanId/remediation",
  updateRemediationStatus
);

export default router;
