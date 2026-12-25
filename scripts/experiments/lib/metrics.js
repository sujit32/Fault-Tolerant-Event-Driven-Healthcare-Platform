const { url } = require("./client");

const SAMPLE = /^([a-zA-Z_:][\w:]*)(?:\{(.*)\})?\s+(\S+)/;
const LABEL = /(\w+)="((?:[^"\\]|\\.)*)"/g;

const parse = (text) =>
  text.split("\n").flatMap((line) => {
    const match = !line.startsWith("#") && SAMPLE.exec(line);
    if (!match) {
      return [];
    }
    const labels = Object.fromEntries(
      [...(match[2] ?? "").matchAll(LABEL)].map((label) => [
        label[1],
        label[2],
      ]),
    );
    return [{ name: match[1], labels, value: Number(match[3]) }];
  });

const scrape = async (service) =>
  parse(await (await fetch(url(service, "/metrics"))).text());

const matches = (sample, name, labels) =>
  sample.name === name &&
  Object.entries(labels).every(([key, value]) => sample.labels[key] === value);

const total = (samples, name, labels = {}) =>
  samples
    .filter((sample) => matches(sample, name, labels))
    .reduce((sum, sample) => sum + sample.value, 0);

const delta = (before, after, name, labels) =>
  total(after, name, labels) - total(before, name, labels);

const bucketDeltas = (before, after, name, labels = {}) =>
  after
    .filter((sample) => matches(sample, `${name}_bucket`, labels))
    .map(({ labels: { le, ...rest }, value }) => ({
      le: le === "+Inf" ? Infinity : Number(le),
      count: value - total(before, `${name}_bucket`, { ...rest, le }),
    }));

module.exports = {
  scrape,
  total,
  delta,
  bucketDeltas,
};
