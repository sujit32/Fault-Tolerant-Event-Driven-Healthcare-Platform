const fs = require("fs");

const BASE_URL = process.env.DLQ_URL || "http://localhost:3008";
const ERROR_WIDTH = 50;

const USAGE = `Usage: npm run dlq -- <command> [options]

Commands:
  list [--status PENDING|REPLAYED|DISCARDED|ARCHIVED] [--queue <queue>] [--limit <n>]
  stats
  show <id>
  replay <id> [--payload <file.json>]
  replay-all [--queue <queue>] [--limit <n>]
  discard <id>

The manager is expected at ${BASE_URL} (set DLQ_URL to change it).`;

const parseArgs = (argv) => {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      options[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    } else {
      positional.push(argv[i]);
    }
  }
  return { positional, options };
};

const request = async (method, path, body) => {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    console.error(
      `Cannot reach the DLQ manager at ${BASE_URL} (${err.cause?.code || err.message})`,
    );
    process.exit(1);
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    console.error(
      `${response.status} ${json?.error?.code || ""}: ${json?.error?.message || "request failed"}`,
    );
    process.exit(1);
  }
  return json;
};

const shorten = (text, width) =>
  text && text.length > width ? `${text.slice(0, width - 1)}…` : text || "";

const printTable = (rows) => {
  if (rows.length === 0) {
    console.log("No messages.");
    return;
  }
  console.table(
    rows.map((row) => ({
      id: row.id,
      status: row.status,
      queue: row.source_queue,
      event: row.event_type || "-",
      retries: row.retry_count,
      failures: row.failure_count,
      failed_at: new Date(row.failed_at).toISOString(),
      error: shorten(row.error_message, ERROR_WIDTH),
    })),
  );
};

const queryString = (options, keys) => {
  const params = new URLSearchParams();
  keys.forEach((key) => options[key] && params.set(key, options[key]));
  const text = params.toString();
  return text ? `?${text}` : "";
};

const requireId = (positional) => {
  if (!positional[1]) {
    console.error(`Missing <id>\n\n${USAGE}`);
    process.exit(1);
  }
  return positional[1];
};

const main = async () => {
  const { positional, options } = parseArgs(process.argv.slice(2));
  const command = positional[0];

  switch (command) {
    case "list": {
      const result = await request(
        "GET",
        `/dlq${queryString(options, ["status", "queue", "limit"])}`,
      );
      printTable(result.data);
      break;
    }
    case "stats": {
      const result = await request("GET", "/dlq/stats");
      console.log("By status:", result.byStatus);
      console.table(result.byQueue);
      break;
    }
    case "show":
      console.log(
        JSON.stringify(
          await request("GET", `/dlq/${requireId(positional)}`),
          null,
          2,
        ),
      );
      break;
    case "replay": {
      const body = options.payload
        ? { payload: JSON.parse(fs.readFileSync(options.payload, "utf8")) }
        : {};
      const result = await request(
        "POST",
        `/dlq/${requireId(positional)}/replay`,
        body,
      );
      console.log(
        `Replayed ${result.id} to ${result.source_queue} (replay count ${result.replay_count})`,
      );
      break;
    }
    case "replay-all": {
      const body = {};
      if (options.queue) {
        body.queue = options.queue;
      }
      if (options.limit) {
        body.limit = Number(options.limit);
      }
      const result = await request("POST", "/dlq/replay-all", body);
      console.log(
        `Matched ${result.matched}, replayed ${result.replayed}, failed ${result.failed.length}`,
      );
      result.failed.forEach((failure) =>
        console.log(`  ${failure.id}: ${failure.error}`),
      );
      break;
    }
    case "discard": {
      const result = await request("DELETE", `/dlq/${requireId(positional)}`);
      console.log(`Discarded ${result.id}`);
      break;
    }
    default:
      console.log(USAGE);
      process.exit(command ? 1 : 0);
  }
};

main();
