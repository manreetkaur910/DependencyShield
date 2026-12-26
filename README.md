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

Backend tests use Node.js's built-in test runner.

From the `server` directory:

```bash
npm test
```

Current automated test coverage includes:

- Parsing modern npm lockfiles.
- Preserving version specifications without a lockfile.
- Handling scoped packages.
- Rejecting unsupported lockfile versions.
- Validating malformed manifests and lockfile structures.
- Handling dependencies with unresolved versions.
- Testing vulnerability scanning using mocked API responses.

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

## 11. Author

**Developed as a Software Developer Intern Assessment Project.**

**Project:** DependencyShield – Software Dependency Risk & Vulnerability Management Platform

---

*DependencyShield helps developers understand and track known dependency vulnerabilities through centralized scanning and remediation management.*
