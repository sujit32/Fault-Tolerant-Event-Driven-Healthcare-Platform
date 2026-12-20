const fs = require("fs");
const path = require("path");

const output = process.argv[2];
const MANIFESTS = new Set(["package.json", "package-lock.json"]);
const SKIPPED = new Set(["node_modules", ".git"]);

const walk = (directory) => {
  fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
    if (SKIPPED.has(entry.name)) {
      return;
    }
    const source = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(source);
    } else if (MANIFESTS.has(entry.name)) {
      const target = path.join(output, source);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(source, target);
    }
  });
};

walk(".");
