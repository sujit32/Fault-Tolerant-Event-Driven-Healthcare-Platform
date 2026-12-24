const load = (env) => {
  jest.resetModules();
  Object.assign(process.env, env);
  return require("../constants/config").RETRY_CONFIG;
};

const KEYS = [
  "RETRY_MAX_RETRIES",
  "RETRY_BASE_DELAY_MS",
  "RETRY_MAX_DELAY_MS",
  "RETRY_JITTER_FACTOR",
  "RETRY_BACKOFF_MULTIPLIER",
];

afterEach(() => KEYS.forEach((key) => delete process.env[key]));

describe("retry configuration", () => {
  it("defaults to the thesis values", () => {
    expect(load({})).toMatchObject({
      MAX_RETRIES: 5,
      BASE_DELAY_MS: 1000,
      MAX_DELAY_MS: 30000,
      JITTER_FACTOR: 0.1,
      BACKOFF_MULTIPLIER: 2,
    });
  });

  it("reads overrides and caps retries at the declared tiers", () => {
    expect(
      load({ RETRY_MAX_RETRIES: "25", RETRY_BASE_DELAY_MS: "250" }),
    ).toMatchObject({ MAX_RETRIES: 10, BASE_DELAY_MS: 250 });
  });
});
