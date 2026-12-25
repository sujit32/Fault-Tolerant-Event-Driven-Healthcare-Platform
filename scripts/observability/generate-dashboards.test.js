const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const { buildFiles } = require("./generate-dashboards");

test("committed dashboards match the definitions", () => {
  buildFiles().forEach(({ file, content }) => {
    assert.strictEqual(
      fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"),
      content,
      file,
    );
  });
});

test("panel ids and dashboard uids are unique", () => {
  const dashboards = buildFiles().map(({ content }) => JSON.parse(content));
  const uids = dashboards.map(({ uid }) => uid);
  assert.strictEqual(new Set(uids).size, uids.length);
  dashboards.forEach(({ panels }) => {
    assert.strictEqual(new Set(panels.map(({ id }) => id)).size, panels.length);
  });
});
