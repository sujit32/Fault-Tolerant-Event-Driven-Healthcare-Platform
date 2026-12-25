const fs = require("fs");
const path = require("path");
const { PROMETHEUS, DASHBOARDS } = require("./dashboard-definitions");

const OUTPUT_DIR = path.join(__dirname, "../../docker/grafana/dashboards");
const PANEL_WIDTH = 12;
const PANEL_HEIGHT = 8;
const COLUMNS = 2;
const LETTERS = "ABCDEF";

const targets = (panel) =>
  panel.sql
    ? [{ refId: "A", format: "table", rawQuery: true, rawSql: panel.sql }]
    : panel.queries.map(([expr, legendFormat], index) => ({
        refId: LETTERS[index],
        expr,
        legendFormat,
        ...(panel.type === "stat" && { instant: true }),
      }));

const buildPanel = (panel, index) => ({
  id: index + 1,
  title: panel.title,
  type: panel.type,
  datasource: panel.datasource ?? PROMETHEUS,
  gridPos: {
    x: (index % COLUMNS) * PANEL_WIDTH,
    y: Math.floor(index / COLUMNS) * PANEL_HEIGHT,
    w: PANEL_WIDTH,
    h: PANEL_HEIGHT,
  },
  fieldConfig: { defaults: { unit: panel.unit ?? "none" }, overrides: [] },
  ...(panel.type === "stat" && {
    options: {
      textMode: "value_and_name",
      reduceOptions: { calcs: ["lastNotNull"] },
    },
  }),
  targets: targets(panel),
});

const buildDashboard = ({ system, uid, title, panels }) => ({
  uid: `${system}-${uid}`,
  title,
  tags: [system],
  schemaVersion: 39,
  refresh: "5s",
  time: { from: "now-15m", to: "now" },
  panels: panels.map(buildPanel),
});

const buildFiles = () =>
  DASHBOARDS.map((dashboard) => ({
    file: path.join(OUTPUT_DIR, dashboard.system, `${dashboard.uid}.json`),
    content: `${JSON.stringify(buildDashboard(dashboard), null, 2)}\n`,
  }));

const readIfPresent = (file) =>
  fs.existsSync(file)
    ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")
    : null;

const run = (checkOnly) => {
  const stale = buildFiles().filter(
    ({ file, content }) => readIfPresent(file) !== content,
  );
  if (checkOnly) {
    stale.forEach(({ file }) => console.error(`Out of date: ${file}`));
    console.log(
      stale.length
        ? "Run npm run dashboards:generate"
        : "Dashboards match the definitions",
    );
    process.exitCode = stale.length ? 1 : 0;
    return;
  }
  stale.forEach(({ file, content }) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    console.log(`Wrote ${path.relative(process.cwd(), file)}`);
  });
};

if (require.main === module) {
  run(process.argv.includes("--check"));
}

module.exports = {
  buildFiles,
  buildDashboard,
};
