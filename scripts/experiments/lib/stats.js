const T_95 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201,
  2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086,
];
const NORMAL_95 = 1.96;

const round = (value) => Math.round(value * 1000) / 1000;

const mean = (values) =>
  values.reduce((total, value) => total + value, 0) / values.length;

const standardDeviation = (values) => {
  if (values.length < 2) {
    return 0;
  }
  const average = mean(values);
  return Math.sqrt(
    values.reduce((total, value) => total + (value - average) ** 2, 0) /
      (values.length - 1),
  );
};

const describe = (values) => {
  const deviation = standardDeviation(values);
  const critical = T_95[values.length - 2] ?? NORMAL_95;
  return {
    n: values.length,
    mean: round(mean(values)),
    sd: round(deviation),
    ci95:
      values.length < 2
        ? null
        : round((critical * deviation) / Math.sqrt(values.length)),
    min: round(Math.min(...values)),
    max: round(Math.max(...values)),
  };
};

const histogramQuantile = (quantile, buckets) => {
  const sorted = [...buckets].sort((a, b) => a.le - b.le);
  const total = sorted.length ? sorted[sorted.length - 1].count : 0;
  if (!total) {
    return null;
  }
  const rank = quantile * total;
  let previous = { le: 0, count: 0 };
  for (const bucket of sorted) {
    if (bucket.count >= rank) {
      if (!Number.isFinite(bucket.le)) {
        return previous.le;
      }
      const inside = bucket.count - previous.count;
      const share = inside ? (rank - previous.count) / inside : 1;
      return round(previous.le + (bucket.le - previous.le) * share);
    }
    previous = bucket;
  }
  return previous.le;
};

const summarise = (runs) => {
  const groups = new Map();
  runs.forEach((run) => {
    groups.set(run.variant, [...(groups.get(run.variant) ?? []), run]);
  });
  return [...groups].flatMap(([variant, rows]) => {
    const metrics = new Set(
      rows.flatMap((row) =>
        Object.keys(row).filter(
          (key) => key !== "repeat" && typeof row[key] === "number",
        ),
      ),
    );
    return [...metrics].map((metric) => ({
      variant,
      metric,
      ...describe(
        rows.map((row) => row[metric]).filter((v) => typeof v === "number"),
      ),
    }));
  });
};

module.exports = {
  round,
  mean,
  describe,
  histogramQuantile,
  summarise,
};
