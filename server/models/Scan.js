
import mongoose from "mongoose";

const vulnerabilitySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
    },
    summary: {
      type: String,
      default: "",
    },
    details: {
      type: String,
      default: "",
    },
    aliases: {
      type: [String],
      default: [],
    },
    severity: {
      type: String,
      default: "UNKNOWN",
    },
    severityScores: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    affectedRanges: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    fixedVersions: {
      type: [String],
      default: [],
    },
    references: {
      type: [String],
      default: [],
    },
    published: String,
    modified: String,
    source: {
      type: String,
      default: "OSV.dev",
    },
    remediationStatus: {
      type: String,
      enum: ["open", "in_progress", "resolved"],
      default: "open",
    },
  },
  { _id: false }
);

const dependencyResultSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    version: {
      type: String,
      default: null,
    },
    versionSpec: {
      type: String,
      default: null,
    },
    dependencyType: String,
    isDirect: Boolean,
    isDev: Boolean,
    isOptional: Boolean,
    source: String,
    dependencyPath: String,
    vulnerabilities: {
      type: [vulnerabilitySchema],
      default: [],
    },
  },
  { _id: false }
);

const skippedDependencySchema = new mongoose.Schema(
  {
    name: String,
    versionSpec: String,
    reason: String,
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },

    projectName: {
      type: String,
      required: true,
    },

    ecosystem: {
      type: String,
      default: "npm",
    },

    manifestSource: {
      type: String,
      enum: ["package.json", "package-lock.json"],
      required: true,
    },

    exactVersionsAvailable: {
      type: Boolean,
      default: false,
    },

    totalDependencies: {
      type: Number,
      default: 0,
    },

    scannedDependencies: {
      type: Number,
      default: 0,
    },

    skippedDependencies: {
      type: Number,
      default: 0,
    },

    vulnerableDependencies: {
      type: Number,
      default: 0,
    },

    totalVulnerabilities: {
      type: Number,
      default: 0,
    },

    cleanDependencies: {
      type: Number,
      default: 0,
    },

    results: {
      type: [dependencyResultSchema],
      default: [],
    },

    skipped: {
      type: [skippedDependencySchema],
      default: [],
    },

    source: {
      type: String,
      default: "OSV.dev",
    },

    scannedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const Scan = mongoose.model("Scan", scanSchema);

export default Scan;
