const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { summarise } = require("./stats");
const { ROOT } = require("./platform");

const toCsv = (rows) => {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value) => JSON.stringify(value ?? "");
  return [
    columns.join(","),
    ...rows.map((row) => columns.map((column) => cell(row[column])).join(",")),
  ].join("\n");
};

const toMarkdown = (title, rows) =>
  [
    `# ${title}`,
    "",
    "| Variant | Metric | n | Mean | SD | 95% CI (±) | Min | Max |",
    "|---|---|---|---|---|---|---|---|",
    ...rows.map(
      (row) =>
        `| ${row.variant} | ${row.metric} | ${row.n} | ${row.mean} | ${row.sd} | ${row.ci95 ?? "-"} | ${row.min} | ${row.max} |`,
    ),
    "",
  ].join("\n");

const commit = () => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
  } catch (error) {
    return null;
  }
};

const createReport = (name, context) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const directory = path.join(ROOT, "results", `${name}-${stamp}`);
  fs.mkdirSync(directory, { recursive: true });
  const write = (file, content) =>
    fs.writeFileSync(path.join(directory, file), content);
  const runs = [];

  write(
    "environment.json",
    JSON.stringify(
      {
        ...context,
        commit: commit(),
        node: process.version,
        platform: `${os.type()} ${os.release()}`,
        cpus: os.cpus().length,
        memoryBytes: os.totalmem(),
      },
      null,
      2,
    ),
  );

  return {
    directory,
    add(run) {
      runs.push(run);
      const summary = summarise(runs);
      write("runs.json", JSON.stringify(runs, null, 2));
      write("runs.csv", toCsv(runs));
      write("summary.csv", toCsv(summary));
      write("summary.md", toMarkdown(name, summary));
      console.log(JSON.stringify(run));
    },
    resources(label, samples) {
      if (samples.length) {
        write(
          `resources-${label}.csv`,
          ["time,container,cpu,memory", ...samples].join("\n"),
        );
      }
    },
  };
};

module.exports = {
  createReport,
};
