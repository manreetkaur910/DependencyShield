
import express from "express";

import {
  runProjectScan,
  getProjectScans,
  getScanById,
} from "../controllers/scanController.js";

const router = express.Router();

router.post("/:projectId/scan", runProjectScan);

router.get("/:projectId/scans", getProjectScans);

router.get("/:projectId/scans/:scanId", getScanById);

export default router;
