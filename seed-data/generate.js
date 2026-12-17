const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { convert } = require("./convert-synthea");

const IMAGE_NAME = "healthcare-synthea";
const DEFAULTS = {
  patients: "100",
  seed: "42",
  referenceDate: "20261201",
};

const parseArgs = (argv) => {
  const args = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]
      .replace(/^--/, "")
      .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    args[key] = argv[i + 1];
  }
  return args;
};

const run = (command, args) => {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args[0]} failed`);
  }
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const syntheaDir = path.join(__dirname, "synthea");
  const outputDir = path.join(__dirname, ".synthea-output");

  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });

  run("docker", ["build", "-t", IMAGE_NAME, syntheaDir]);
  run("docker", [
    "run",
    "--rm",
    "-v",
    `${outputDir}:/output`,
    "-v",
    `${path.join(syntheaDir, "synthea.properties")}:/config/synthea.properties:ro`,
    IMAGE_NAME,
    "-p",
    args.patients,
    "-s",
    args.seed,
    "-cs",
    args.seed,
    "-r",
    args.referenceDate,
    "-c",
    "/config/synthea.properties",
  ]);

  const summary = await convert({
    input: path.join(outputDir, "csv"),
    patients: Number(args.patients),
  });
  console.log("Seed written:", summary);
};

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
