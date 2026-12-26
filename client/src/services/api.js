
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json"
  },
  timeout: 30000
});

export const getProjects = () => api.get("/projects");

export const createProject = (projectData) =>
  api.post("/projects", projectData);

export const getProjectScans = (projectId) =>
  api.get(`/projects/${projectId}/scans`);

export const getScanDetails = (projectId, scanId) =>
  api.get(`/projects/${projectId}/scans/${scanId}`);

export const runScan = (projectId, manifest, lockfile) =>
  api.post(
    `/projects/${projectId}/scan`,
    { manifest, lockfile },
    { timeout: 90000 }
  );

export const updateRemediation = (
  projectId,
  scanId,
  packageName,
  vulnerabilityId,
  status
) =>
  api.patch(`/projects/${projectId}/scans/${scanId}/remediation`, {
    packageName,
    vulnerabilityId,
    status
  });

export default api;
