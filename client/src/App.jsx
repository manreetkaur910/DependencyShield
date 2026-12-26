
import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  LayoutDashboard,
  FolderKanban,
  ScanSearch,
  RefreshCw,
  Plus,
  Search,
  ShieldAlert,
  AlertTriangle,
  Clock3,
  ChevronRight,
  FileJson,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  ExternalLink
} from "lucide-react";

import {
  getProjects,
  createProject,
  getProjectScans,
  getScanDetails,
  runScan,
  updateRemediation
} from "./services/api";

import "./App.css";

function App() {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [scans, setScans] = useState([]);
  const [selectedScan, setSelectedScan] = useState(null);

  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [loadingScanId, setLoadingScanId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showProjectForm, setShowProjectForm] = useState(false);

  const [projectForm, setProjectForm] = useState({
    name: "",
    description: "",
    repositoryUrl: "",
    ecosystem: "npm"
  });

  const [manifestFile, setManifestFile] = useState(null);
  const [lockfileFile, setLockfileFile] = useState(null);
  const [search, setSearch] = useState("");

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getProjects();
      const projectList = response.data.data || [];

      setProjects(projectList);

      if (projectList.length > 0) {
        setSelectedProject((current) =>
          projectList.some((project) => project._id === current)
            ? current
            : projectList[0]._id
        );
      } else {
        setSelectedProject("");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to connect to the backend. Check whether the server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (selectedProject) {
      loadScans(selectedProject);
    } else {
      setScans([]);
      setSelectedScan(null);
    }
  }, [selectedProject]);

  const loadScans = async (projectId) => {
    try {
      const response = await getProjectScans(projectId);
      const scanList = response.data.data || [];

      setScans(scanList);

      if (scanList.length > 0) {
        await loadScanDetails(projectId, scanList[0]._id);
      } else {
        setSelectedScan(null);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load scan history."
      );
    }
  };

  const loadScanDetails = async (projectId, scanId) => {
  try {
    setLoadingScanId(scanId);
    setError("");

    console.log("Loading scan details:", scanId);

    const response = await getScanDetails(projectId, scanId);

    const scanData = response.data.data;

    if (!scanData) {
      throw new Error("Scan details were not returned by the server.");
    }

    setSelectedScan(scanData);

    console.log("Scan details loaded successfully:", scanData._id);

  } catch (err) {
    console.error("Unable to load scan details:", err);

    setError(
      err.response?.data?.message ||
      err.message ||
      "Unable to load scan details."
    );
  } finally {
    setLoadingScanId(null);
  }
};
  const handleCreateProject = async (event) => {
    event.preventDefault();

    try {
      setError("");
      setNotice("");

      const response = await createProject(projectForm);
      const newProject = response.data.data;

      setProjects((current) => [newProject, ...current]);
      setSelectedProject(newProject._id);

      setProjectForm({
        name: "",
        description: "",
        repositoryUrl: "",
        ecosystem: "npm"
      });

      setShowProjectForm(false);
      setNotice("Project created successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create project."
      );
    }
  };

  const readJsonFile = async (file) => {
    if (!file) return null;

    try {
      return JSON.parse(await file.text());
    } catch {
      throw new Error(`${file.name} is not valid JSON.`);
    }
  };

  const handleRunScan = async (event) => {
    event.preventDefault();

    if (!selectedProject) {
      setError("Please create or select a project first.");
      return;
    }

    if (!manifestFile) {
      setError("Please select a package.json file.");
      return;
    }

    try {
      setScanning(true);
      setError("");
      setNotice("");

      const manifest = await readJsonFile(manifestFile);
      const lockfile = lockfileFile
        ? await readJsonFile(lockfileFile)
        : null;

      const response = await runScan(
        selectedProject,
        manifest,
        lockfile
      );

      const newScan = response.data.data;

      setNotice("Dependency scan completed successfully.");
      setManifestFile(null);
      setLockfileFile(null);

      await loadScans(selectedProject);
      await loadScanDetails(selectedProject, newScan._id);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "The dependency scan failed."
      );
    } finally {
      setScanning(false);
    }
  };

  const handleStatusChange = async (
    packageName,
    vulnerabilityId,
    status
  ) => {
    if (!selectedScan) return;

    try {
      setError("");

      await updateRemediation(
        selectedProject,
        selectedScan._id,
        packageName,
        vulnerabilityId,
        status
      );

      await loadScanDetails(selectedProject, selectedScan._id);
      setNotice("Remediation status updated.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update remediation status."
      );
    }
  };

  const findings = useMemo(() => {
    const results = selectedScan?.results || [];

    return results.flatMap((dependency) =>
      (dependency.vulnerabilities || []).map((vulnerability) => ({
        ...vulnerability,
        packageName: dependency.name,
        packageVersion: dependency.version
      }))
    );
  }, [selectedScan]);

  const filteredFindings = findings.filter((finding) => {
    const searchText = search.toLowerCase();

    return (
      finding.id?.toLowerCase().includes(searchText) ||
      finding.summary?.toLowerCase().includes(searchText) ||
      finding.packageName?.toLowerCase().includes(searchText)
    );
  });

  const stats = {
    projects: projects.length,
    scans: scans.length,
    vulnerable: selectedScan?.vulnerableDependencies || 0,
    vulnerabilities: selectedScan?.totalVulnerabilities || 0
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={23} />
          </div>

          <div>
            <h2>DependencyShield</h2>
            <span>DEPENDENCY SECURITY</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          <a className="nav-item active" href="#dashboard">
            <LayoutDashboard size={18} />
            Dashboard
          </a>

          <a className="nav-item" href="#projects">
            <FolderKanban size={18} />
            Projects
          </a>

          <a className="nav-item" href="#scanner">
            <ScanSearch size={18} />
            Dependency scanner
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="security-note">
            <ShieldCheck size={20} />
            <strong>Security insights</strong>
            <p>
              Monitor open-source dependencies and track known risks.
            </p>
          </div>

          <span className="sidebar-version">
            DependencyShield · v1.0
          </span>
        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>Security overview</strong>
          </div>

          <div className="topbar-right">
            <span className="connection-indicator">
              <span className="status-dot"></span>
              API workspace
            </span>

            <button
              className="icon-button"
              onClick={loadProjects}
              title="Refresh projects"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </header>

        <div className="page-content" id="dashboard">

          <div className="page-heading">
            <div>
              <div className="eyebrow">
                DEPENDENCY INTELLIGENCE
              </div>

              <h1>Security overview</h1>

              <p>
                Monitor project dependencies, identify vulnerabilities,
                and track remediation.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => setShowProjectForm(true)}
            >
              <Plus size={17} />
              New project
            </button>
          </div>

          {error && (
            <div className="alert error-alert">
              <CircleAlert size={18} />
              {error}
              <button onClick={() => setError("")}>
                Dismiss
              </button>
            </div>
          )}

          {notice && (
            <div className="alert success-alert">
              <CheckCircle2 size={18} />
              {notice}
              <button onClick={() => setNotice("")}>
                Dismiss
              </button>
            </div>
          )}

          {showProjectForm && (
            <section className="panel form-panel">

              <div className="section-heading">
                <div>
                  <h2>Create a project</h2>
                  <p>
                    Add a project to start monitoring dependencies.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => setShowProjectForm(false)}
                >
                  Cancel
                </button>
              </div>

              <form
                onSubmit={handleCreateProject}
                className="project-form"
              >
                <label>
                  Project name *

                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={projectForm.name}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        name: e.target.value
                      })
                    }
                    placeholder="e.g. My Node Application"
                  />
                </label>

                <label>
                  Description

                  <textarea
                    maxLength={500}
                    value={projectForm.description}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        description: e.target.value
                      })
                    }
                    placeholder="Briefly describe your project"
                  />
                </label>

                <label>
                  Repository URL

                  <input
                    type="url"
                    value={projectForm.repositoryUrl}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        repositoryUrl: e.target.value
                      })
                    }
                    placeholder="https://github.com/username/repository"
                  />
                </label>

                <button className="primary-button" type="submit">
                  Create project
                </button>
              </form>
            </section>
          )}

          <section className="stats-grid">

            <StatCard
              icon={<FolderKanban />}
              label="Total projects"
              value={stats.projects}
              color="blue"
            />

            <StatCard
              icon={<ScanSearch />}
              label="Scans in this project"
              value={stats.scans}
              color="purple"
            />

            <StatCard
              icon={<ShieldAlert />}
              label="Vulnerable packages"
              value={stats.vulnerable}
              color="red"
            />

            <StatCard
              icon={<AlertTriangle />}
              label="Total findings"
              value={stats.vulnerabilities}
              color="orange"
            />

          </section>

          {/* Selected Scan Summary */}
          <section className="panel scan-summary-panel">

            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  SCAN ANALYTICS
                </div>

                <h2>Scan Summary</h2>

                <p>
                  {selectedScan
                    ? `Dependency analysis for ${selectedScan.projectName || "selected project"}`
                    : "Select a scan to view its dependency analysis."}
                </p>
              </div>

              {selectedScan && (
                <span className="count-label">
                  {selectedScan.manifestSource || "Unknown source"}
                </span>
              )}
            </div>

            <div className="stats-grid">

              <StatCard
                icon={<FileJson />}
                label="Total dependencies"
                value={selectedScan?.totalDependencies ?? "—"}
                color="blue"
              />

              <StatCard
                icon={<CheckCircle2 />}
                label="Scanned dependencies"
                value={selectedScan?.scannedDependencies ?? "—"}
                color="purple"
              />

              <StatCard
                icon={<AlertTriangle />}
                label="Skipped dependencies"
                value={selectedScan?.skippedDependencies ?? "—"}
                color="orange"
              />

              <StatCard
                icon={<ShieldAlert />}
                label="Vulnerable dependencies"
                value={selectedScan?.vulnerableDependencies ?? "—"}
                color="red"
              />

            </div>

            {selectedScan && (
              <div className="scan-note">
                <AlertTriangle size={16} />

                {selectedScan.exactVersionsAvailable
                  ? "Exact dependency versions were available from the lockfile."
                  : "Exact dependency versions were unavailable. Some dependencies may have been skipped because only version ranges were provided."}
              </div>
            )}

          </section>

          <section className="content-grid">

            <div className="main-column">

              <section className="panel" id="projects">

                <div className="section-heading">
                  <div>
                    <h2>Your projects</h2>
                    <p>
                      Select a project to inspect its scan history.
                    </p>
                  </div>

                  <span className="count-label">
                    {projects.length} projects
                  </span>
                </div>

                {loading ? (
                  <LoadingState text="Loading projects..." />
                ) : projects.length === 0 ? (
                  <EmptyState
                    title="No projects yet"
                    message="Create your first project to get started."
                  />
                ) : (
                  <div className="project-list">
                    {projects.map((project) => (
                      <button
                        key={project._id}
                        className={`project-row ${
                          selectedProject === project._id
                            ? "selected"
                            : ""
                        }`}
                        onClick={() =>
                          setSelectedProject(project._id)
                        }
                      >
                        <div className="project-symbol">
                          <FolderKanban size={19} />
                        </div>

                        <div className="project-info">
                          <strong>{project.name}</strong>
                          <span>
                            {project.description || "No description"}
                          </span>
                        </div>

                        <span className="ecosystem-tag">
                          {project.ecosystem || "npm"}
                        </span>

                        <ChevronRight size={17} />
                      </button>
                    ))}
                  </div>
                )}

              </section>

              <section className="panel scanner-panel" id="scanner">

                <div className="section-heading">
                  <div>
                    <div className="eyebrow">
                      ANALYSIS ENGINE
                    </div>

                    <h2>Scan dependencies</h2>

                    <p>
                      Upload your npm manifest and optionally its lockfile.
                    </p>
                  </div>

                  <div className="scanner-icon">
                    <ScanSearch size={23} />
                  </div>
                </div>

                <form onSubmit={handleRunScan}>

                  <label className="file-label">
                    <span>
                      <FileJson size={17} />
                      package.json <b>Required</b>
                    </span>

                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) =>
                        setManifestFile(e.target.files?.[0] || null)
                      }
                    />

                    <small>
                      {manifestFile
                        ? manifestFile.name
                        : "Choose your package.json file"}
                    </small>
                  </label>

                  <label className="file-label">
                    <span>
                      <FileJson size={17} />
                      package-lock.json <b>Optional</b>
                    </span>

                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) =>
                        setLockfileFile(e.target.files?.[0] || null)
                      }
                    />

                    <small>
                      {lockfileFile
                        ? lockfileFile.name
                        : "Choose your package-lock.json file"}
                    </small>
                  </label>

                  <div className="scan-note">
                    <AlertTriangle size={16} />
                    A lockfile provides exact installed versions for
                    more precise version-based checks. Without it,
                    version ranges may be skipped.
                  </div>

                  <button
                    type="submit"
                    className="primary-button scan-button"
                    disabled={scanning || !selectedProject}
                  >
                    {scanning ? (
                      <>
                        <LoaderCircle className="spin" size={18} />
                        Scanning dependencies...
                      </>
                    ) : (
                      <>
                        <ScanSearch size={18} />
                        Run security scan
                      </>
                    )}
                  </button>

                </form>
              </section>

            </div>

            <div className="side-column">

              <section className="panel">

  <div className="section-heading">
    <div>
      <h2>Scan history</h2>
      <p>
        Previous scans for the selected project.
      </p>
    </div>

    <Clock3 size={19} className="muted-icon" />
  </div>

  {scans.length === 0 ? (
    <EmptyState
      title="No scans available"
      message="Run your first scan to see its results here."
    />
  ) : (
    <div className="scan-history">

      {scans.map((scan) => (
        <button
          type="button"
          key={scan._id}
          className={`history-item ${
            selectedScan?._id === scan._id ? "selected" : ""
          }`}
          onClick={() => {
            console.log("SCAN HISTORY CLICKED:", scan._id);

            loadScanDetails(selectedProject, scan._id);
          }}
          disabled={loadingScanId !== null}
          aria-label={`View scan from ${formatDate(scan.scannedAt)}`}
          aria-pressed={selectedScan?._id === scan._id}
        >

          <div className="history-icon">
            {loadingScanId === scan._id ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <ScanSearch size={17} />
            )}
          </div>

          <div>
            <strong>
              {scan.vulnerableDependencies} vulnerable packages
            </strong>

            <span>
              {formatDate(scan.scannedAt)}
            </span>
          </div>

          <ChevronRight size={16} />

        </button>
      ))}

    </div>
  )}

</section>

              <section className="source-card">
                <div className="source-icon">
                  <ShieldCheck size={22} />
                </div>

                <strong>Powered by OSV.dev</strong>

                <p>
                  Vulnerability information is retrieved from the
                  Open Source Vulnerabilities database.
                </p>

                <a
                  href="https://osv.dev/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Explore OSV.dev <ExternalLink size={14} />
                </a>
              </section>

            </div>

          </section>

          <section className="panel findings-panel">

            <div className="section-heading findings-heading">
              <div>
                <div className="eyebrow">
                  SECURITY FINDINGS
                </div>

                <h2>Vulnerability findings</h2>

                <p>
                  {selectedScan
                    ? `Results from scan on ${formatDate(selectedScan.scannedAt)}`
                    : "Select a scan to inspect its findings."}
                </p>
              </div>

              <div className="search-box">
                <Search size={16} />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search findings..."
                />
              </div>
            </div>

            {!selectedScan ? (
              <EmptyState
                title="No scan selected"
                message="Run a scan or select a previous scan to view findings."
              />
            ) : filteredFindings.length === 0 ? (
              <EmptyState
                title="No matching findings"
                message="Try another search term or inspect a different scan."
              />
            ) : (
              <div className="table-wrapper">
                <table className="findings-table">

                  <thead>
                    <tr>
                      <th>Advisory / Package</th>
                      <th>Severity</th>
                      <th>Summary</th>
                      <th>Remediation</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredFindings.map((finding) => (
                      <tr key={`${finding.packageName}-${finding.id}`}>
                        <td>
                          <strong>{finding.id}</strong>

                          <span>
                            {finding.packageName} @ {finding.packageVersion}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`severity ${
                              finding.severity?.toLowerCase()
                            }`}
                          >
                            {finding.severity || "UNKNOWN"}
                          </span>
                        </td>

                        <td className="summary-cell">
                          {finding.summary}

                          {finding.references?.[0] && (
                            <a
                              href={finding.references[0]}
                              target="_blank"
                              rel="noreferrer"
                              className="advisory-link"
                            >
                              Advisory details <ExternalLink size={13} />
                            </a>
                          )}
                        </td>

                        <td>
                          <select
                            className={`status-select ${
                              finding.remediationStatus
                            }`}
                            value={finding.remediationStatus || "open"}
                            onChange={(e) =>
                              handleStatusChange(
                                finding.packageName,
                                finding.id,
                                e.target.value
                              )
                            }
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In progress</option>
                            <option value="resolved">Resolved</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>

                </table>
              </div>
            )}

            {selectedScan && (
              <div className="findings-footer">
                <span>
                  Showing {filteredFindings.length} of {findings.length} findings
                </span>

                <span>
                  Source: <strong>{selectedScan.source || "OSV.dev"}</strong>
                </span>
              </div>
            )}

          </section>

          <footer className="page-footer">
            <span>
              DependencyShield · Dependency risk management
            </span>

            <span>
              Educational security analysis tool · Not a complete security audit
            </span>
          </footer>

        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>
        {icon}
      </div>

      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function LoadingState({ text }) {
  return (
    <div className="empty-state">
      <LoaderCircle className="spin" size={22} />
      <p>{text}</p>
    </div>
  );
}

function EmptyState({ title, message }) {
  return (
    <div className="empty-state">
      <ShieldCheck size={24} />
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}

export default App;
