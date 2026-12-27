# DependencyShield
### Software Dependency Risk & Vulnerability Management Platform

DependencyShield is a MERN-stack web application designed to help developers identify known security vulnerabilities in npm project dependencies, review vulnerability details, and track remediation progress.

It analyzes dependency manifests and lockfiles, retrieves vulnerability information from the **OSV.dev vulnerability database**, and stores scan results for later review.

## 1. Problem Statement

Modern software applications rely on third-party packages. These dependencies can contain known security vulnerabilities that may expose applications to security risks.

Manually checking every dependency is time-consuming. DependencyShield simplifies this process by providing a centralized interface to analyze npm dependencies, identify known vulnerabilities, and track remediation status.

## 2. Key Features

- **Project Management:** Create and manage npm projects.
- **Dependency Analysis:** Upload or provide `package.json` and `package-lock.json` files.
- **Lockfile Support:** Parse npm lockfile versions 1, 2, and 3.
- **Exact Version Detection:** Identify installed package versions using lockfile information.
- **Manifest-Only Analysis:** Preserve version specifications when a lockfile is unavailable and clearly identify dependencies that cannot be scanned using exact versions.
- **Vulnerability Detection:** Query OSV.dev for known vulnerabilities affecting exact dependency versions.
- **Vulnerability Details:** Review advisory IDs, descriptions, severity information, affected ranges, fixed versions, and references.
- **Scan History:** Save and revisit previous scan results.
- **Remediation Tracking:** Mark individual vulnerability findings as Open, In Progress, or Resolved.
- **Search and Filtering:** Find vulnerability findings within scan results.
- **Scan Summary:** View dependency counts, scanned dependencies, skipped dependencies, and vulnerable packages.

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| HTTP Client | Axios |
| Vulnerability Intelligence | OSV.dev API |
| Testing | Node.js built-in test runner |
| Development Tools | VS Code, Git, npm |

## 4. System Architecture

The application follows a client-server architecture.

1. The React frontend allows users to create projects and submit dependency files.
2. The Express backend validates the submitted data.
3. The dependency parser extracts package names, versions, and dependency information.
4. The OSV service queries OSV.dev for vulnerabilities affecting exact package versions.
5. Scan results and vulnerability findings are stored in MongoDB.
6. The frontend retrieves scan history and displays findings.
7. Users can update remediation statuses, which are persisted in the database.

### Project Structure

```text
DependencyShield/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── projectController.js
│   │   ├── scanController.js
│   │   └── remediationController.js
│   ├── models/
│   │   ├── Project.js
│   │   └── Scan.js
│   ├── routes/
│   │   ├── projectRoutes.js
│   │   ├── scanRoutes.js
│   │   └── remediationRoutes.js
│   ├── services/
│   │   ├── dependencyParser.js
│   │   └── osvService.js
│   ├── tests/
│   │   ├── dependencyParser.test.js
│   │   └── osvService.test.js
│   ├── .env
│   ├── package.json
│   └── server.js
│
├── .gitignore
└── README.md
```

### Application Screenshots

The following screenshots demonstrate the main features and workflows of DependencyShield.

#### 1. Dashboard

The main dashboard provides an overview of projects and vulnerability scanning activity.

![DependencyShield Dashboard](screenshots/dashboard.png)

#### 2. Dependency Scan Results

Displays detected dependencies, vulnerability findings, severity information, and scan statistics.

![Dependency Scan Results](screenshots/scan-results.png)

#### 3. Vulnerability Details

Provides detailed information about identified vulnerabilities, including advisory descriptions, affected versions, and available remediation information.

![Vulnerability Details](screenshots/vulnerability-details.png)

#### 4. Remediation Tracking

Allows users to track vulnerability remediation through Open, In Progress, and Resolved statuses.

![Remediation Tracking](screenshots/remediation-tracking.png)

## 5. Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account or a running MongoDB instance
- Git

### Step 1: Clone the repository

```bash
git clone https://github.com/manreetkaur910/DependencyShield.git
cd DependencyShield
```

### Step 2: Install backend dependencies

```bash
cd server
npm install
```

### Step 3: Configure environment variables

Create a `.env` file inside the `server` directory.

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_random_secret_value
```

Replace the MongoDB placeholder with your own connection string. Never publish your actual credentials or secret values.

### Step 4: Start the backend

From the `server` directory:

```bash
npm run dev
```

The backend runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

### Step 5: Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

### Step 6: Start the frontend

```bash
npm run dev
```

Open the Vite URL displayed in the terminal, normally:

`http://localhost:5173`

## 6. API Endpoints

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/projects` | Create a project |
| GET | `/projects` | Retrieve projects |
| GET | `/projects/:projectId` | Retrieve a project |
| PUT | `/projects/:projectId` | Update a project |
| DELETE | `/projects/:projectId` | Delete a project |
| POST | `/projects/:projectId/scan` | Run a dependency scan |
| GET | `/projects/:projectId/scans` | Retrieve scan history |
| GET | `/projects/:projectId/scans/:scanId` | Retrieve scan details |
| PATCH | `/projects/:projectId/scans/:scanId/remediation` | Update remediation status |

### Scan Request

The scan endpoint accepts dependency manifest data in JSON format.

```json
{
  "manifest": {
    "name": "demo-project",
    "dependencies": {
      "lodash": "4.17.20"
    }
  },
  "lockfile": {
    "name": "demo-project",
    "lockfileVersion": 3,
    "packages": {
      "": {
        "name": "demo-project"
      },
      "node_modules/lodash": {
        "version": "4.17.20"
      }
    }
  }
}
```

The lockfile provides exact installed package versions, which are used for vulnerability queries.

## 7. Vulnerability Data Source

DependencyShield uses the **OSV.dev API** to retrieve known vulnerability information.

OSV.dev provides vulnerability data across supported open-source ecosystems.

Official resource: https://osv.dev/

API documentation: https://google.github.io/osv.dev/api/

The application queries vulnerabilities using package ecosystem, package name, and exact version.

## 8. Testing

Backend tests use Node.js's built-in test runner to verify dependency parsing, vulnerability scanning, API response handling, and controller behavior.

From the `server` directory, run:

```bash
npm test
```

### Automated Test Coverage

The automated test suite includes:

- Parsing modern npm lockfiles (versions 2 and 3).
- Parsing legacy npm lockfiles (version 1).
- Preserving version specifications when no lockfile is available.
- Handling scoped packages and nested dependency paths.
- Rejecting unsupported lockfile versions.
- Validating malformed manifests and lockfile structures.
- Recursively validating nested dependencies in legacy lockfiles.
- Handling dependencies with unresolved versions.
- Testing vulnerability scanning using mocked OSV.dev API responses.
- Validating OSV.dev batch response structures and vulnerability details.
- Handling API errors, invalid JSON responses, and request failures.
- Maintaining consistent dependency totals in scan history.
- Handling duplicate package entries during remediation updates.
- Verifying expected API response structures and error status codes.

### Assessment Activity Testing

Additional automated tests were introduced through four independent CodeZero assessment activities:

1. **Nested Lockfile Validation:** Tests malformed nested dependencies and valid recursive dependency structures.
2. **OSV Response Reliability:** Tests response validation, vulnerability data handling, and API error scenarios.
3. **Scan History Reliability:** Tests consistency between total, scanned, and skipped dependency counts.
4. **Remediation Reliability:** Tests vulnerability updates across duplicate package entries, missing findings, and database errors.

Each activity was tested independently on its respective Git branch using the Node.js test runner.

## 9. Important Limitations

- The current implementation focuses on the npm ecosystem.
- Exact-version vulnerability scanning requires a supported lockfile or otherwise available exact package versions.
- Manifest-only scans cannot reliably determine installed versions from semver ranges.
- Vulnerability results depend on the information available from OSV.dev.
- The application does not perform static code analysis, dynamic application security testing, or a complete security audit.
- Remediation statuses are tracking information; marking a finding as Resolved does not automatically modify the project's dependencies or verify that a vulnerability has been fixed.
- The platform is an educational software project and should not be treated as a replacement for professional security auditing.

## 10. Future Enhancements

- Support for additional package ecosystems.
- Automated dependency update recommendations.
- Exportable vulnerability reports.
- More advanced risk prioritization.
- Authentication and role-based access control.
- Integration with CI/CD pipelines.

## 11. CodeZero Assessment Activities

The project was enhanced through four focused CodeZero activities. Each activity was implemented on a separate Git branch, tested, committed, and submitted through an individual pull request.

| Activity | Improvement | Pull Request |
|---|---|---|
| Activity 1 | Added recursive validation for nested dependencies in legacy npm lockfiles. | [PR #1](https://github.com/manreetkaur910/DependencyShield/pull/1) |
| Activity 2 | Hardened OSV.dev vulnerability response validation and error handling. | [PR #2](https://github.com/manreetkaur910/DependencyShield/pull/2) |
| Activity 3 | Fixed dependency total inconsistencies in scan history. | [PR #3](https://github.com/manreetkaur910/DependencyShield/pull/3) |
| Activity 4 | Fixed remediation updates when duplicate package entries exist in scan results. | [PR #4](https://github.com/manreetkaur910/DependencyShield/pull/4) |

### AI Development Experience – Code0

Code0 was used as an AI-assisted development tool during the development and improvement of DependencyShield. It helped analyze existing code, identify edge cases, refine implementation approaches, and assist with writing automated tests.

The following four activities demonstrate how Code0 was used and how its suggested changes were independently verified.

#### Activity 1: Nested Legacy Lockfile Validation

- **Code0 assistance:** Assisted with analyzing recursive dependency parsing and identifying validation gaps in nested npm lockfile structures.
- **Independent verification:** Reviewed the parser changes and tested malformed nested entries, invalid nested dependency structures, repeated package names in ancestor chains, and multiple nested branches.
- **Outcome:** Improved recursive validation and added automated test coverage. All 14 tests passed on the activity branch.
- **Pull Request:** [PR #1](https://github.com/manreetkaur910/DependencyShield/pull/1)

#### Activity 2: OSV.dev Response Reliability

- **Code0 assistance:** Assisted with reviewing vulnerability API response handling, identifying malformed response scenarios, and improving error handling.
- **Independent verification:** Examined the response validation logic and ran automated tests for response structures, vulnerability details, invalid JSON, HTTP errors, and request failures.
- **Outcome:** Improved reliability of OSV.dev response processing. All 14 tests passed on the activity branch.
- **Pull Request:** [PR #2](https://github.com/manreetkaur910/DependencyShield/pull/2)

#### Activity 3: Scan History Reliability

- **Code0 assistance:** Assisted with investigating inconsistencies between dependency totals and the scanned and skipped dependency counts saved in scan history.
- **Independent verification:** Reviewed the controller logic and tested duplicate dependency results, total-count consistency, and failure handling when vulnerability scanning fails.
- **Outcome:** Improved consistency of persisted scan history and added controller-level tests. All 12 tests passed on the activity branch.
- **Pull Request:** [PR #3](https://github.com/manreetkaur910/DependencyShield/pull/3)

#### Activity 4: Duplicate Package Remediation

- **Code0 assistance:** Assisted with investigating remediation failures when the same package appeared in multiple scan-result rows.
- **Independent verification:** Reviewed the controller changes and tested vulnerability matching across duplicate package rows, missing vulnerability findings, and database save failures.
- **Outcome:** Improved remediation handling for duplicate package entries while preserving expected API response codes. All 13 tests passed on the activity branch.
- **Pull Request:** [PR #4](https://github.com/manreetkaur910/DependencyShield/pull/4)

**Responsible AI-assisted development:** Code0 was used as a development assistant, not as a replacement for engineering judgment. Suggested changes were reviewed, tested, and validated independently. The developer remains responsible for understanding the implementation and its limitations.

Each activity includes targeted automated tests covering the corresponding changes. The activities were tested independently on their respective branches.

## 12. Author

**Developed as a Software Developer Intern Assessment Project.**

**Project:** DependencyShield – Software Dependency Risk & Vulnerability Management Platform

---

*DependencyShield helps developers understand and track known dependency vulnerabilities through centralized scanning and remediation management.*
