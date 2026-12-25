const { execFile, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { SERVICES, System } = require("../config");
const { api, ok, url, waitFor } = require("./client");

const ROOT = path.join(__dirname, "../../..");
const PUMBA_IMAGE =
  process.env.PUMBA_IMAGE || "ghcr.io/alexei-led/pumba:0.10.1";
const TC_IMAGE = process.env.PUMBA_TC_IMAGE || "gaiadocker/iproute2";
const K6_IMAGE = process.env.K6_IMAGE || "grafana/k6:0.54.0";
const BROKER_CONTAINER = "healthcare-rabbitmq";
const HEALTH_SECONDS = 420;
const STATS_INTERVAL_MS = 3000;

const readEnvFile = (file) =>
  fs.existsSync(file)
    ? Object.fromEntries(
        fs
          .readFileSync(file, "utf8")
          .split(/\r?\n/)
          .map((line) => /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line))
          .filter(Boolean)
          .map((match) => [match[1], match[2]]),
      )
    : {};

const run = (command, args, { input, cwd, env } = {}) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { cwd, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) =>
        error
          ? reject(
              new Error(
                `${command} ${args.join(" ")} failed: ${stderr.trim()}`,
              ),
            )
          : resolve(stdout),
    );
    if (input !== undefined) {
      child.stdin.end(input);
    }
  });

const createPlatform = (system) => {
  const directory = path.join(ROOT, `${system}-system`);
  const settings = readEnvFile(path.join(directory, ".env"));
  const container = (service) => `healthcare-${service}-${system}`;

  const compose = (args, env) =>
    run("docker", ["compose", ...args], { cwd: directory, env });

  const management = async (method, route) => {
    const credentials = Buffer.from(
      `${settings.RABBITMQ_USER}:${settings.RABBITMQ_PASSWORD}`,
    ).toString("base64");
    try {
      const response = await fetch(`http://localhost:15672/api${route}`, {
        method,
        headers: { authorization: `Basic ${credentials}` },
      });
      return response.ok ? await response.json().catch(() => null) : null;
    } catch (error) {
      return null;
    }
  };

  const waitReady = async () => {
    for (const service of SERVICES[system]) {
      await waitFor(
        async () => ok(await api("GET", url(service, "/health"))),
        HEALTH_SECONDS,
        `${service} to be healthy`,
      );
    }
    if (system === System.RABBITMQ) {
      await waitFor(
        async () =>
          (await management("GET", "/queues/%2F/notification-service.events"))
            ?.consumers > 0,
        HEALTH_SECONDS,
        "consumers to attach",
      );
    }
  };

  const ip = async (name) =>
    (
      await run("docker", [
        "inspect",
        "--format",
        "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}",
        name,
      ])
    ).trim();

  return {
    settings,
    waitReady,
    brokerContainer: BROKER_CONTAINER,
    container,
    start: (service) => compose(["start", service]),
    kill: (service) => compose(["kill", service]),
    async reset(profile) {
      const env = profile ? { TOPOLOGY_PROFILE: profile } : {};
      await compose(["down", "-v", "--remove-orphans"], env);
      await compose(["up", "-d"], env);
      await waitReady();
    },
    async partition(source, targetContainer, seconds) {
      const target = await ip(targetContainer);
      await run("docker", [
        "run",
        "--rm",
        "-v",
        "/var/run/docker.sock:/var/run/docker.sock",
        PUMBA_IMAGE,
        "netem",
        "--tc-image",
        TC_IMAGE,
        "--duration",
        `${seconds}s`,
        "--target",
        target,
        "loss",
        "--percent",
        "100",
        container(source),
      ]);
    },
    purge: (queue) => management("DELETE", `/queues/%2F/${queue}/contents`),
    async setFailureRate(service, rate) {
      const result = await api(
        "PUT",
        url(service, "/admin/failure-injection"),
        { rate },
      );
      if (!ok(result)) {
        throw new Error(`Could not set the failure rate on ${service}`);
      }
    },
    async k6(script, env) {
      const flags = Object.entries(env).flatMap(([key, value]) => [
        "-e",
        `${key}=${value}`,
      ]);
      const output = await run(
        "docker",
        [
          "run",
          "--rm",
          "-i",
          "--add-host",
          "host.docker.internal:host-gateway",
          ...flags,
          K6_IMAGE,
          "run",
          "--quiet",
          "-",
        ],
        { input: fs.readFileSync(script, "utf8") },
      );
      return JSON.parse(output.slice(output.indexOf("{")));
    },
    async version() {
      const output = await run("docker", [
        "version",
        "--format",
        "{{.Server.Version}}",
      ]);
      return output.trim();
    },
    sampleResources() {
      const samples = [];
      let child = null;
      const sample = () => {
        if (child) {
          return;
        }
        const at = new Date().toISOString();
        let output = "";
        child = spawn("docker", [
          "stats",
          "--no-stream",
          "--format",
          "{{.Name}},{{.CPUPerc}},{{.MemUsage}}",
        ]);
        child.stdout.on("data", (chunk) => (output += chunk));
        child.on("error", () => (child = null));
        child.on("close", () => {
          output
            .split("\n")
            .filter((line) => line.startsWith("healthcare-"))
            .forEach((line) => samples.push(`${at},${line.trim()}`));
          child = null;
        });
      };
      sample();
      const timer = setInterval(sample, STATS_INTERVAL_MS);
      return () => {
        clearInterval(timer);
        child?.kill();
        return samples;
      };
    },
  };
};

module.exports = {
  ROOT,
  createPlatform,
};
