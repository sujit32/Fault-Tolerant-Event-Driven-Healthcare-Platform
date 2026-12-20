const fs = require("fs");
const path = require("path");

const FILE_BLOCK = /^### `([^`\n]+)`\n\n```[A-Za-z]*\n([\s\S]*?)\n```$/gm;
const ALLOWED_ROOTS = ["docker", "rabbitmq-system", "rest-system", "scripts", "seed-data", "shared", "load-tests", "chaos"];
const ROOT_FILES = new Set(["package.json", ".gitignore", ".gitattributes", ".dockerignore", ".env.example"]);

const isSafe = (relativePath) => {
  const normalized = path.posix.normalize(relativePath);
  if (path.isAbsolute(normalized) || normalized.startsWith("..")) {
    return false;
  }
  return ROOT_FILES.has(normalized) || ALLOWED_ROOTS.includes(normalized.split("/")[0]);
};

const main = () => {
  const [markdownFile, ...flags] = process.argv.slice(2);
  if (!markdownFile) {
    console.error("Usage: node scripts/apply-phase.js <PHASE_FILE.md> [--dry-run]");
    process.exit(1);
  }
  const dryRun = flags.includes("--dry-run");
  const repoRoot = process.cwd();
  const markdown = fs.readFileSync(markdownFile, "utf8").replace(/\r\n/g, "\n");

  let written = 0;
  let skipped = 0;
  for (const match of markdown.matchAll(FILE_BLOCK)) {
    const [, relativePath, content] = match;
    if (!isSafe(relativePath)) {
      console.warn(`skipped (outside the project): ${relativePath}`);
      skipped += 1;
      continue;
    }
    const target = path.join(repoRoot, relativePath);
    if (!dryRun) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `${content}\n`);
    }
    console.log(`${dryRun ? "would write" : "wrote"} ${relativePath}`);
    written += 1;
  }

  console.log(`\n${written} files ${dryRun ? "found" : "written"}, ${skipped} skipped`);
  if (written === 0) {
    process.exit(1);
  }
};

main();