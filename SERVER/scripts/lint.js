import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const rootDir = process.cwd();
const targets = [];

const collectJsFiles = (dirPath) => {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      collectJsFiles(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      targets.push(fullPath);
    }
  }
};

const indexFile = path.join(rootDir, "index.js");
if (fs.existsSync(indexFile)) targets.push(indexFile);
collectJsFiles(path.join(rootDir, "src"));

let failed = 0;
for (const file of targets) {
  const result = spawnSync(process.execPath, ["--check", file], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    failed += 1;
  }
}

if (failed > 0) {
  console.error(`Lint check failed for ${failed} file(s).`);
  process.exit(1);
}

console.log(`Syntax lint passed for ${targets.length} file(s).`);
