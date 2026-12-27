
import mongoose from "mongoose";
import Scan from "../models/Scan.js";

const VALID_STATUSES = ["open", "in_progress", "resolved"];

export const updateRemediationStatus = async (req, res) => {
  try {
    const { projectId, scanId } = req.params;
    const { packageName, vulnerabilityId, status } = req.body;

    // Validate MongoDB IDs
    if (
      !mongoose.isValidObjectId(projectId) ||
      !mongoose.isValidObjectId(scanId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project or scan ID"
      });
    }

    // Validate request fields
    if (!packageName || !vulnerabilityId || !status) {
      return res.status(400).json({
        success: false,
        message: "packageName, vulnerabilityId and status are required"
      });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be open, in_progress, or resolved"
      });
    }

    // Find the scan belonging to this project
    const scan = await Scan.findOne({
      _id: scanId,
      project: projectId
    });

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: "Scan not found"
      });
    }

    // Find all rows for the affected dependency
    const dependencies = scan.results.filter(
      (item) => item.name === packageName
    );

    if (dependencies.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Dependency not found in this scan"
      });
    }

    // A package may appear in multiple rows for different versions or paths.
    const vulnerabilities = dependencies.flatMap(
      (dependency) => dependency.vulnerabilities
    ).filter((item) => item.id === vulnerabilityId);

    if (vulnerabilities.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vulnerability not found"
      });
    }

    for (const vulnerability of vulnerabilities) {
      vulnerability.remediationStatus = status;
    }

    await scan.save();

    return res.status(200).json({
      success: true,
      message: "Remediation status updated successfully",
      data: {
        packageName,
        vulnerabilityId,
        remediationStatus: status
      }
    });

  } catch (error) {
    console.error("Remediation update error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update remediation status"
    });
  }
};
