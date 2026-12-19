const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { OUTPUT_DIR, buildFiles } = require("./generate-definitions");

test("committed definitions match the topology", () => {
  buildFiles().forEach(({ file, content }) => {
    const committed = fs.readFileSync(path.join(OUTPUT_DIR, file), "utf8");
    assert.strictEqual(
      committed,
      content,
      `${file} is out of date, run npm run rabbitmq:generate`,
    );
  });
});

test("committed definitions are valid JSON with the expected sections", () => {
  buildFiles().forEach(({ file }) => {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(OUTPUT_DIR, file), "utf8"),
    );
    ["exchanges", "queues", "bindings"].forEach((section) => {
      assert.ok(
        Array.isArray(parsed[section]) && parsed[section].length > 0,
        `${file} has no ${section}`,
      );
    });
  });
});
