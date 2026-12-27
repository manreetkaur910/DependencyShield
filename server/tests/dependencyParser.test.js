
import test from "node:test";
import assert from "node:assert/strict";

import { parseDependencies } from "../services/dependencyParser.js";

const manifest = {
  name: "demo-app",
  dependencies: {
    express: "^4.21.0",
    "@babel/core": "^7.26.0",
  },
  devDependencies: {
    nodemon: "^3.1.0",
  },
  optionalDependencies: {
    fsevents: "^2.3.0",
  },
};

test("parses exact versions from a modern lockfile", () => {
  const lockfile = {
    name: "demo-app",
    lockfileVersion: 3,
    packages: {
      "": {
        name: "demo-app",
        dependencies: {
          express: "^4.21.0",
          "@babel/core": "^7.26.0",
        },
        devDependencies: {
          nodemon: "^3.1.0",
        },
      },
      "node_modules/express": {
        version: "4.21.2",
      },
      "node_modules/@babel/core": {
        version: "7.26.0",
      },
      "node_modules/nodemon": {
        version: "3.1.9",
        dev: true,
      },
      "node_modules/debug": {
        version: "4.4.0",
      },
    },
  };

  const result = parseDependencies(manifest, lockfile);

  assert.equal(result.exactVersionsAvailable, true);
  assert.equal(result.totalDependencies, 4);

  const express = result.dependencies.find(
    (item) => item.name === "express"
  );

  assert.equal(express.version, "4.21.2");
  assert.equal(express.isDirect, true);
  assert.equal(express.dependencyType, "production");

  const debug = result.dependencies.find(
    (item) => item.name === "debug"
  );

  assert.equal(debug.isDirect, false);
  assert.equal(debug.dependencyType, "transitive");
});

test("preserves version ranges without a lockfile", () => {
  const result = parseDependencies(manifest);

  assert.equal(result.exactVersionsAvailable, false);

  const express = result.dependencies.find(
    (item) => item.name === "express"
  );

  assert.equal(express.version, null);
  assert.equal(express.versionSpec, "^4.21.0");
});

test("supports scoped package names", () => {
  const lockfile = {
    lockfileVersion: 3,
    packages: {
      "node_modules/@babel/core": {
        version: "7.26.0",
      },
    },
  };

  const result = parseDependencies(manifest, lockfile);

  assert.equal(result.dependencies[0].name, "@babel/core");
});

test("rejects unsupported lockfile versions", () => {
  assert.throws(
    () =>
      parseDependencies(manifest, {
        lockfileVersion: 99,
        packages: {},
      }),
    /Unsupported/
  );
});

test("rejects an invalid manifest", () => {
  assert.throws(
    () => parseDependencies(null),
    /valid package.json/
  );
});
test("accepts an empty manifest with zero dependencies", () => {
  const result = parseDependencies({ name: "empty-app" });

  assert.equal(result.totalDependencies, 0);
  assert.equal(result.dependencies.length, 0);
  assert.equal(result.exactVersionsAvailable, false);
});

test("rejects invalid dependency section types", () => {
  assert.throws(
    () =>
      parseDependencies({
        name: "invalid-app",
        dependencies: "express",
      }),
    /dependencies must be an object/
  );
});

test("rejects malformed modern lockfile packages", () => {
  assert.throws(
    () =>
      parseDependencies(manifest, {
        lockfileVersion: 3,
        packages: "invalid",
      }),
    /Invalid package-lock.json/
  );
});

test("rejects malformed lockfile package entries", () => {
  assert.throws(
    () =>
      parseDependencies(manifest, {
        lockfileVersion: 3,
        packages: {
          "node_modules/express": null,
        },
      }),
    /Invalid package-lock.json/
  );
});

test("rejects a null dependency entry nested in a legacy lockfile", () => {
  assert.throws(
    () =>
      parseDependencies(manifest, {
        lockfileVersion: 1,
        dependencies: {
          express: {
            version: "4.21.2",
            dependencies: {
              debug: null,
            },
          },
        },
      }),
    /invalid dependency entry/
  );
});

test("rejects an invalid nested dependencies value in a legacy lockfile", () => {
  assert.throws(
    () =>
      parseDependencies(manifest, {
        lockfileVersion: 1,
        dependencies: {
          express: {
            version: "4.21.2",
            dependencies: {
              debug: {
                version: "4.4.0",
                dependencies: "invalid",
              },
            },
          },
        },
      }),
    /nested dependencies must be an object/
  );
});

test("accepts a repeated package name in a legacy ancestor chain", () => {
  const result = parseDependencies(
    { name: "demo-app" },
    {
      lockfileVersion: 1,
      dependencies: {
        alpha: {
          version: "1.0.0",
          dependencies: {
            beta: {
              version: "2.0.0",
              dependencies: {
                alpha: {
                  version: "3.0.0",
                },
              },
            },
          },
        },
      },
    }
  );

  assert.deepEqual(
    result.dependencies.map(({ name, dependencyPath }) => ({
      name,
      dependencyPath,
    })),
    [
      { name: "alpha", dependencyPath: "node_modules/alpha" },
      {
        name: "beta",
        dependencyPath: "node_modules/alpha/node_modules/beta",
      },
      {
        name: "alpha",
        dependencyPath:
          "node_modules/alpha/node_modules/beta/node_modules/alpha",
      },
    ]
  );
});

test("uses the correct dependency paths for multiple legacy nested branches", () => {
  const result = parseDependencies(
    { name: "demo-app" },
    {
      lockfileVersion: 1,
      dependencies: {
        alpha: {
          version: "1.0.0",
          dependencies: {
            beta: {
              version: "2.0.0",
              dependencies: {
                left: { version: "3.0.0" },
              },
            },
            gamma: {
              version: "4.0.0",
              dependencies: {
                right: { version: "5.0.0" },
              },
            },
          },
        },
      },
    }
  );

  assert.deepEqual(
    result.dependencies.map(({ name, dependencyPath }) => ({
      name,
      dependencyPath,
    })),
    [
      { name: "alpha", dependencyPath: "node_modules/alpha" },
      {
        name: "beta",
        dependencyPath: "node_modules/alpha/node_modules/beta",
      },
      {
        name: "left",
        dependencyPath:
          "node_modules/alpha/node_modules/beta/node_modules/left",
      },
      {
        name: "gamma",
        dependencyPath: "node_modules/alpha/node_modules/gamma",
      },
      {
        name: "right",
        dependencyPath:
          "node_modules/alpha/node_modules/gamma/node_modules/right",
      },
    ]
  );
});
