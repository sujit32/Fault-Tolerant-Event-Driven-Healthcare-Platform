const {
  Experiment,
  System,
  TopologyProfile,
  PARAMETERS,
  QUICK,
} = require("./config");
const { createPlatform } = require("./lib/platform");
const { createReport } = require("./lib/report");

const SCENARIOS = {
  [Experiment.E1]: require("./scenarios/e1-service-crash"),
  [Experiment.E2]: require("./scenarios/e2-failure-injection"),
  [Experiment.E3]: require("./scenarios/e3-poison-messages"),
  [Experiment.E4]: require("./scenarios/e4-network-partition"),
  [Experiment.E5]: require("./scenarios/e5-load"),
};
const PREFLIGHT = "preflight";
const DEFAULT_REPEATS = 5;
const PREFLIGHT_SECONDS = 3;

const USAGE = `Usage: npm run experiment -- <e1|e2|e3|e4|e5|preflight> --system <rest|rabbitmq> [options]
  --repeats N   runs per variant (default ${DEFAULT_REPEATS})
  --quick       small values to check that the experiment works
  --fresh       recreate the containers and data before every run`;

const parseArguments = ([name, ...rest]) => {
  const options = { name, repeats: DEFAULT_REPEATS };
  for (let index = 0; index < rest.length; index += 1) {
    const flag = rest[index].replace(/^--/, "");
    if (flag === "quick" || flag === "fresh") {
      options[flag] = true;
    } else if (flag === "system" || flag === "repeats") {
      options[flag] = rest[(index += 1)];
    } else {
      throw new Error(USAGE);
    }
  }
  options.repeats = Number(options.repeats);
  const known = SCENARIOS[options.name] || options.name === PREFLIGHT;
  if (
    !known ||
    !Object.values(System).includes(options.system) ||
    !(options.repeats >= 1)
  ) {
    throw new Error(USAGE);
  }
  return options;
};

const preflight = async (system, platform) => {
  console.log(`Docker ${await platform.version()}`);
  await platform.waitReady();
  console.log("All services healthy");
  const rest = system === System.REST;
  await platform.partition(
    rest ? "appointment-service" : "pharmacy-service",
    rest ? platform.container("pharmacy-service") : platform.brokerContainer,
    PREFLIGHT_SECONDS,
  );
  console.log("Pumba network partition ran");
  const summary = await platform.k6(require.resolve("./k6/workflow.js"), {
    TARGET: "http://host.docker.internal:3001/health",
    BODY: "{}",
    RATE: 1,
    DURATION: "2s",
  });
  console.log(`k6 ran ${summary.requests} requests`);
};

const main = async () => {
  const { name, system, repeats, quick, fresh } = parseArguments(
    process.argv.slice(2),
  );
  const platform = createPlatform(system);
  if (name === PREFLIGHT) {
    await preflight(system, platform);
    return;
  }

  const parameters = { ...PARAMETERS[name], ...(quick && QUICK[name]) };
  const scenario = SCENARIOS[name];
  await platform.waitReady();
  const report = createReport(`${name}-${system}${quick ? "-quick" : ""}`, {
    experiment: name,
    system,
    repeats,
    quick: Boolean(quick),
    fresh: Boolean(fresh),
    parameters,
    settings: Object.fromEntries(
      Object.entries(platform.settings).filter(
        ([key]) => !/PASSWORD|COOKIE|USER/.test(key),
      ),
    ),
    docker: await platform.version(),
  });
  console.log(`Results: ${report.directory}`);

  let profile = system === System.RABBITMQ ? TopologyProfile.EVENTS : undefined;
  if (profile && name === Experiment.E3) {
    await platform.reset(profile);
  }
  try {
    for (const variant of scenario.variants(parameters, system)) {
      for (let repeat = 1; repeat <= repeats; repeat += 1) {
        const wanted = variant.profile ?? profile;
        if (fresh || wanted !== profile) {
          profile = wanted;
          await platform.reset(profile);
        }
        console.log(`Running ${name} ${JSON.stringify(variant)} #${repeat}`);
        const result = await scenario({
          system,
          platform,
          parameters,
          variant,
          report,
          repeat,
        });
        report.add({ repeat, ...result });
      }
    }
  } finally {
    if (profile === TopologyProfile.NO_DLX) {
      await platform.reset(TopologyProfile.EVENTS);
    }
  }
  console.log(`Done. See ${report.directory}`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
