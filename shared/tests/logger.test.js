const logger = require("../utils/logger");
const { symbols } = require("pino");

describe("logger", () => {
  it("removes error fields that can carry personal data", () => {
    let line = "";
    const stream = logger[symbols.streamSym];
    const write = stream.write;
    stream.write = (chunk) => {
      line += chunk;
      return true;
    };
    const level = logger.level;
    logger.level = "error";

    const err = Object.assign(new Error("duplicate key"), {
      detail: "Key (email)=(a@example.test) already exists.",
      body: '{"firstName":"Jane"}',
    });
    logger.error({ err }, "failed");

    stream.write = write;
    logger.level = level;
    expect(line).toContain("duplicate key");
    expect(line).not.toContain("a@example.test");
    expect(line).not.toContain("Jane");
  });
});
