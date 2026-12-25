const { DASHBOARDS } = require("./dashboard-definitions");

const PROMETHEUS_URL = process.env.PROMETHEUS_URL || "http://localhost:9090";

const api = async (path) => (await fetch(`${PROMETHEUS_URL}${path}`)).json();

const run = async (system) => {
  const { data } = await api("/api/v1/targets?state=active");
  const down = data.activeTargets.filter((target) => target.health !== "up");
  console.log(
    `Targets: ${data.activeTargets.length - down.length} up, ${down.length} down`,
  );
  down.forEach((target) =>
    console.log(`  DOWN ${target.scrapeUrl} ${target.lastError}`),
  );

  let invalid = 0;
  for (const dashboard of DASHBOARDS.filter(
    (entry) => entry.system === system,
  )) {
    console.log(`\n${dashboard.title}`);
    for (const panel of dashboard.panels.filter((entry) => entry.queries)) {
      const results = await Promise.all(
        panel.queries.map(([expr]) =>
          api(`/api/v1/query?query=${encodeURIComponent(expr)}`),
        ),
      );
      const failed = results.find((result) => result.status !== "success");
      const rows = results.reduce(
        (total, result) => total + (result.data?.result.length ?? 0),
        0,
      );
      invalid += failed ? 1 : 0;
      const label = failed ? "ERROR" : rows ? "data " : "empty";
      console.log(
        `  ${label} ${panel.title}${failed ? `: ${failed.error}` : ""}`,
      );
    }
  }
  process.exitCode = invalid || down.length ? 1 : 0;
};

const system = process.argv[2];

if (!DASHBOARDS.some((entry) => entry.system === system)) {
  console.error("Usage: check-monitoring.js <rest|rabbitmq>");
  process.exit(1);
}

run(system).catch((err) => {
  console.error(`Prometheus is not reachable: ${err.message}`);
  process.exit(1);
});
