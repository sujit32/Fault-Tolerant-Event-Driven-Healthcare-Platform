const test = require("node:test");
const assert = require("node:assert");
const { describe, histogramQuantile, summarise } = require("./lib/stats");

test("describes repeated runs with a t based confidence interval", () => {
  assert.deepStrictEqual(describe([10, 12, 14]), {
    n: 3,
    mean: 12,
    sd: 2,
    ci95: 4.969,
    min: 10,
    max: 14,
  });
  assert.strictEqual(describe([5]).ci95, null);
});

test("interpolates a quantile from histogram buckets", () => {
  const buckets = [
    { le: 1, count: 50 },
    { le: 2, count: 100 },
    { le: Infinity, count: 100 },
  ];
  assert.strictEqual(histogramQuantile(0.75, buckets), 1.5);
  assert.strictEqual(histogramQuantile(0.95, []), null);
});

test("summarises each variant and skips missing values", () => {
  const rows = summarise([
    { repeat: 1, variant: "a", delay: 2 },
    { repeat: 2, variant: "a", delay: null },
  ]);
  assert.deepStrictEqual(
    rows.map(({ metric, n }) => [metric, n]),
    [["delay", 1]],
  );
});
