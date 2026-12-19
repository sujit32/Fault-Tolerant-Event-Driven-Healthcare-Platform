const fs = require("fs");
const path = require("path");
const { TopologyProfile } = require("@healthcare/shared/enums");
const { buildDefinitions } = require("@healthcare/shared/topology");

const OUTPUT_DIR = path.join(__dirname, "..", "..", "docker", "rabbitmq");

const PROFILE_FILES = {
  [TopologyProfile.EVENTS]: "definitions-events.json",
  [TopologyProfile.NO_DLX]: "definitions-no-dlx.json",
};

const buildFiles = () =>
  Object.entries(PROFILE_FILES).map(([profile, file]) => ({
    file,
    content: `${JSON.stringify(buildDefinitions(profile), null, 2)}\n`,
  }));

const main = () => {
  const checkOnly = process.argv.includes("--check");
  const drifted = [];

  buildFiles().forEach(({ file, content }) => {
    const target = path.join(OUTPUT_DIR, file);
    if (checkOnly) {
      const current = fs.existsSync(target)
        ? fs.readFileSync(target, "utf8")
        : null;
      if (current !== content) {
        drifted.push(file);
      }
    } else {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
      fs.writeFileSync(target, content);
      console.log(`wrote ${path.relative(process.cwd(), target)}`);
    }
  });

  if (checkOnly) {
    if (drifted.length > 0) {
      console.error(
        `Definitions out of date: ${drifted.join(", ")}. Run npm run rabbitmq:generate`,
      );
      process.exit(1);
    }
    console.log("RabbitMQ definitions match the topology");
  }
};

if (require.main === module) {
  main();
}

module.exports = {
  OUTPUT_DIR,
  PROFILE_FILES,
  buildFiles,
};
