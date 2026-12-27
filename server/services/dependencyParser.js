/**
 * DependencyShield - npm dependency parser
 *
 * Supports:
 * - package.json
 * - package-lock.json versions 1, 2 and 3
 *
 * Lockfile versions provide resolved package versions.
 * package.json alone provides version specifications only.
 */

const isValidObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const getDependencyType = (packageName, manifest) => {
  if (manifest.optionalDependencies?.[packageName]) {
    return "optional";
  }

  if (manifest.devDependencies?.[packageName]) {
    return "development";
  }

  if (manifest.dependencies?.[packageName]) {
    return "production";
  }

  return "transitive";
};

const getDirectDependencyNames = (manifest) => {
  return new Set([
    ...Object.keys(manifest.dependencies || {}),
    ...Object.keys(manifest.devDependencies || {}),
    ...Object.keys(manifest.optionalDependencies || {}),
  ]);
};

// Extract package name from paths such as:
// node_modules/express
// node_modules/@babel/core
// node_modules/express/node_modules/debug
const getPackageNameFromPath = (packagePath) => {
  const parts = packagePath.split("/");
  const index = parts.lastIndexOf("node_modules");

  if (index === -1 || index + 1 >= parts.length) {
    return null;
  }

  const first = parts[index + 1];

  if (first.startsWith("@")) {
    const second = parts[index + 2];
    return second ? `${first}/${second}` : null;
  }

  return first;
};

const parseModernLockfile = (lockfile, manifest) => {
  const packages = lockfile.packages || {};
  const directNames = getDirectDependencyNames(manifest);

  const dependencies = [];

  for (const [packagePath, details] of Object.entries(packages)) {
    // The empty path represents the root application.
    if (!packagePath || details.link) {
      continue;
    }

    const name =
      details.name || getPackageNameFromPath(packagePath);

    if (!name || !details.version) {
      continue;
    }

    const isDirect = directNames.has(name);

    dependencies.push({
      name,
      version: details.version,
      versionSpec: null,
      dependencyType: isDirect
        ? getDependencyType(name, manifest)
        : "transitive",
      isDirect,
      isDev: Boolean(details.dev),
      isOptional: Boolean(details.optional),
      source: "package-lock.json",
      dependencyPath: packagePath,
    });
  }

  return dependencies;
};

const parseLegacyLockfile = (lockfile, manifest) => {
  const dependencies = [];
  const directNames = getDirectDependencyNames(manifest);

  const visit = (dependencyTree, parentPath = "") => {
    if (!dependencyTree) return;

    for (const [name, details] of Object.entries(dependencyTree)) {
      if (!isValidObject(details)) {
        throw new Error(
          "Invalid package-lock.json: invalid dependency entry"
        );
      }

      if (
        details.dependencies !== undefined &&
        !isValidObject(details.dependencies)
      ) {
        throw new Error(
          "Invalid package-lock.json: nested dependencies must be an object"
        );
      }

      const currentPath = parentPath
        ? `${parentPath}/node_modules/${name}`
        : `node_modules/${name}`;

      if (details.version) {
        const isDirect = directNames.has(name);

        dependencies.push({
          name,
          version: details.version,
          versionSpec: null,
          dependencyType: isDirect
            ? getDependencyType(name, manifest)
            : "transitive",
          isDirect,
          isDev: Boolean(details.dev),
          isOptional: Boolean(details.optional),
          source: "package-lock.json",
          dependencyPath: currentPath,
        });
      }

      visit(details.dependencies, currentPath);
    }
  };

  visit(lockfile.dependencies);

  return dependencies;
};

const parseManifestOnly = (manifest) => {
  const dependencies = [];

  const groups = [
    ["dependencies", "production"],
    ["devDependencies", "development"],
    ["optionalDependencies", "optional"],
  ];

  for (const [field, dependencyType] of groups) {
    for (const [name, versionSpec] of Object.entries(
      manifest[field] || {}
    )) {
      dependencies.push({
        name,
        version: null,
        versionSpec,
        dependencyType,
        isDirect: true,
        isDev: dependencyType === "development",
        isOptional: dependencyType === "optional",
        source: "package.json",
        dependencyPath: null,
      });
    }
  }

  return dependencies;
};

export const parseDependencies = (manifest, lockfile = null) => {
  // Validate package.json itself.
  if (!isValidObject(manifest)) {
    throw new Error("A valid package.json object is required");
  }

  // Validate dependency sections in package.json.
  const dependencySections = [
    "dependencies",
    "devDependencies",
    "optionalDependencies",
  ];

  for (const section of dependencySections) {
    if (
      manifest[section] !== undefined &&
      !isValidObject(manifest[section])
    ) {
      throw new Error(
        `Invalid package.json: ${section} must be an object`
      );
    }
  }

  // No lockfile: use version specifications from package.json.
  if (lockfile === null) {
    const dependencies = parseManifestOnly(manifest);

    return {
      projectName: manifest.name || "Unnamed project",
      source: "package.json",
      exactVersionsAvailable: false,
      totalDependencies: dependencies.length,
      dependencies,
    };
  }

  // Validate package-lock.json itself.
  if (!isValidObject(lockfile)) {
    throw new Error("Invalid package-lock.json object");
  }

  // Only npm lockfile versions 1, 2 and 3 are supported.
  if (![1, 2, 3].includes(lockfile.lockfileVersion)) {
    throw new Error("Unsupported package-lock.json version");
  }

  // Validate the appropriate lockfile structure.
  if (lockfile.lockfileVersion === 1) {
    if (
      lockfile.dependencies !== undefined &&
      !isValidObject(lockfile.dependencies)
    ) {
      throw new Error(
        "Invalid package-lock.json: dependencies must be an object"
      );
    }

    for (const details of Object.values(lockfile.dependencies || {})) {
      if (!isValidObject(details)) {
        throw new Error(
          "Invalid package-lock.json: invalid dependency entry"
        );
      }

      if (
        details.dependencies !== undefined &&
        !isValidObject(details.dependencies)
      ) {
        throw new Error(
          "Invalid package-lock.json: nested dependencies must be an object"
        );
      }
    }
  } else {
    if (
      lockfile.packages !== undefined &&
      !isValidObject(lockfile.packages)
    ) {
      throw new Error(
        "Invalid package-lock.json: packages must be an object"
      );
    }

    for (const details of Object.values(lockfile.packages || {})) {
      if (!isValidObject(details)) {
        throw new Error(
          "Invalid package-lock.json: invalid package entry"
        );
      }
    }
  }

  // Parse the lockfile according to its version.
  const dependencies =
    lockfile.lockfileVersion === 1
      ? parseLegacyLockfile(lockfile, manifest)
      : parseModernLockfile(lockfile, manifest);

  return {
    projectName: manifest.name || "Unnamed project",
    source: "package-lock.json",
    exactVersionsAvailable: true,
    totalDependencies: dependencies.length,
    dependencies,
  };
};