import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, "..");
const srcDir = path.join(clientRoot, "src");

const listSourceFiles = (dir) => {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(fullPath));
    } else if (/\.(js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
};

const resolveRelativeImport = (fromFile, specifier) => {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, "index.js"),
    path.join(base, "index.jsx"),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
};

test("App.jsx defines all core application routes", () => {
  const appSource = fs.readFileSync(path.join(srcDir, "App.jsx"), "utf8");
  const requiredRoutes = [
    "/",
    "/contact",
    "/login",
    "/register",
    "/register/:userType",
    "/customer-dashboard",
    "/restaurant-dashboard",
    "/rider-dashboard",
    "/admin-dashboard",
    "/order-now",
    "/restaurant-details/:restaurantId",
    "/cart",
  ];

  for (const route of requiredRoutes) {
    assert.ok(
      appSource.includes(`path="${route}"`),
      `Missing route "${route}" in src/App.jsx`,
    );
  }
});

test("All relative imports across src/ resolve to existing files", () => {
  const files = listSourceFiles(srcDir);
  const importRegex = /(?:import|export)\s+(?:[^"'()]+?\s+from\s+)?["'](\.[^"']+)["']/g;
  const missing = [];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const specifier = match[1];
      if (!resolveRelativeImport(file, specifier)) {
        missing.push(`${path.relative(clientRoot, file)} -> ${specifier}`);
      }
    }
  }

  assert.deepEqual(missing, [], `Unresolved imports found:\n${missing.join("\n")}`);
});

test("src/ contains no hardcoded backend secrets", () => {
  const files = listSourceFiles(srcDir);
  const forbiddenPatterns = [
    /rzp_live_[A-Za-z0-9]+/,
    /rzp_test_[A-Za-z0-9]+/,
    /mongodb\+srv:\/\//,
    /CLOUDINARY_API_SECRET/,
    /JWT_SECRET/,
    /GMAIL_PASS(?:CODE)?/,
  ];

  const violations = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(content)) {
        violations.push(`${path.relative(clientRoot, file)} matched ${pattern}`);
      }
    }
  }

  assert.deepEqual(violations, [], `Potential secrets found:\n${violations.join("\n")}`);
});

test("ApiConfig attaches per-tab role header and credentials", () => {
  const apiConfig = fs.readFileSync(
    path.join(srcDir, "config", "ApiConfig.jsx"),
    "utf8",
  );
  assert.ok(apiConfig.includes("withCredentials: true"));
  assert.ok(apiConfig.includes('config.headers["x-user-role"] = parsed.userType'));
});

test("AuthContext keeps per-tab sessionStorage user and persistent cart", () => {
  const authSource = fs.readFileSync(
    path.join(srcDir, "context", "AuthContext.jsx"),
    "utf8",
  );
  assert.ok(authSource.includes('sessionStorage.getItem("cravingUser")'));
  assert.ok(authSource.includes('const CART_STORAGE_KEY = "cravingCart"'));
  assert.ok(authSource.includes("const isLogin = Boolean(user);"));
  assert.ok(authSource.includes("const role = user ? user.userType : null;"));
});

test("CustomerOrders cancels orders directly without window.confirm", () => {
  const ordersSource = fs.readFileSync(
    path.join(srcDir, "components", "customerDashboard", "CustomerOrders.jsx"),
    "utf8",
  );
  assert.equal(ordersSource.includes("window.confirm"), false);
});
