
import mongoose from "mongoose";

import Project from "../models/Project.js";
import Scan from "../models/Scan.js";

import { parseDependencies } from "../services/dependencyParser.js";
import { scanDependencies } from "../services/osvService.js";

// POST /api/projects/:projectId/scan
export const runProjectScan = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { manifest, lockfile } = req.body;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    if (!manifest || typeof manifest !== "object" ||
        Array.isArray(manifest)) {
      return res.status(400).json({
        success: false,
        message: "A valid package.json manifest is required",
      });
    }

    // Step 1: Extract dependencies.
    const parsed = parseDependencies(manifest, lockfile ?? null);

    if (parsed.totalDependencies === 0) {
      return res.status(400).json({
        success: false,
        message: "No dependencies found in the manifest",
      });
    }

    // Step 2: Query OSV.dev.
    const scanResult = await scanDependencies(parsed.dependencies);

    // Step 3: Save the scan snapshot.
    const scan = await Scan.create({
      project: project._id,
      projectName: parsed.projectName,
      ecosystem: "npm",
      manifestSource: parsed.source,
      exactVersionsAvailable: parsed.exactVersionsAvailable,
      totalDependencies:
        scanResult.scannedDependencies + scanResult.skippedDependencies,
      scannedDependencies: scanResult.scannedDependencies,
      skippedDependencies: scanResult.skippedDependencies,
      vulnerableDependencies: scanResult.vulnerableDependencies,
      totalVulnerabilities: scanResult.totalVulnerabilities,
      cleanDependencies: scanResult.cleanDependencies,
      results: scanResult.results,
      skipped: scanResult.skipped,
      source: "OSV.dev",
      scannedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Dependency scan completed successfully",
      data: scan,
    });
  } catch (error) {
    console.error("Scan error:", error.message);

    if (
      error.message.includes("package.json") ||
      error.message.includes("package-lock.json") ||
      error.message.includes("Unsupported")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(502).json({
      success: false,
      message: "Dependency scan failed. Please try again.",
    });
  }
};

// GET /api/projects/:projectId/scans
export const getProjectScans = async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const scans = await Scan.find({ project: projectId })
      .sort({ scannedAt: -1 })
      .select("-results -skipped");

    return res.status(200).json({
      success: true,
      count: scans.length,
      data: scans,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve scan history",
    });
  }
};

// GET /api/projects/:projectId/scans/:scanId
export const getScanById = async (req, res) => {
  try {
    const { projectId, scanId } = req.params;

    if (
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(scanId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project or scan ID",
      });
    }

    const scan = await Scan.findOne({
      _id: scanId,
      project: projectId,
    });

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found for this project",
      });
    }

    return res.status(200).json({
      success: true,
      data: scan,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve scan",
    });
  }
};
