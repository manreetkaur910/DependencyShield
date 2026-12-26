
import express from "express";

import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/projectController.js";

const router = express.Router();

// POST /api/projects
router.post("/", createProject);

// GET /api/projects
router.get("/", getProjects);

// GET /api/projects/:id
router.get("/:id", getProjectById);

// PUT /api/projects/:id
router.put("/:id", updateProject);

// DELETE /api/projects/:id
router.delete("/:id", deleteProject);

export default router;
