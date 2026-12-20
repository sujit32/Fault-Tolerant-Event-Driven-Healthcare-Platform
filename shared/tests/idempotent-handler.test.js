jest.mock("../clients/redis-client");
jest.mock("../clients/pg-pool");

const { getRedis } = require("../clients/redis-client");
const { withTransaction } = require("../clients/pg-pool");
const { withIdempotency } = require("../messaging/idempotent-handler");

const event = {
  eventId: "e-1",
  idempotencyKey: "k-1",
  eventType: "patient.created",
  payload: {},
};

const buildRedis = (cached) => ({
  get: jest.fn().mockResolvedValue(cached ? "1" : null),
  set: jest.fn().mockResolvedValue("OK"),
});

const buildTransaction = (rowCount) => {
  const client = { query: jest.fn().mockResolvedValue({ rowCount }) };
  withTransaction.mockImplementation((work) => work(client));
  return client;
};

beforeEach(() => jest.clearAllMocks());

describe("withIdempotency", () => {
  it("runs the handler once inside the transaction and caches the key", async () => {
    const redis = buildRedis(false);
    getRedis.mockResolvedValue(redis);
    const client = buildTransaction(1);
    const handler = jest.fn().mockResolvedValue();

    await withIdempotency(handler, { service: "lab-service" })(event, {
      retryCount: 0,
    });

    expect(client.query.mock.calls[0][1]).toEqual(["k-1", "patient.created"]);
    expect(handler).toHaveBeenCalledWith(event, { retryCount: 0, client });
    expect(redis.set).toHaveBeenCalledWith("idempotency:lab-service:k-1", "1", {
      EX: 86400,
    });
  });

  it("skips the handler when the cache has the key", async () => {
    getRedis.mockResolvedValue(buildRedis(true));
    const handler = jest.fn();
    await withIdempotency(handler, { service: "lab-service" })(event, {});
    expect(handler).not.toHaveBeenCalled();
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it("skips the handler when the database already has the event", async () => {
    getRedis.mockResolvedValue(buildRedis(false));
    buildTransaction(0);
    const handler = jest.fn();
    await withIdempotency(handler, { service: "lab-service" })(event, {});
    expect(handler).not.toHaveBeenCalled();
  });

  it("falls back to the database when Redis is down", async () => {
    getRedis.mockRejectedValue(new Error("redis down"));
    buildTransaction(1);
    const handler = jest.fn().mockResolvedValue();
    await withIdempotency(handler, { service: "lab-service" })(event, {});
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not cache the key when the handler fails", async () => {
    const redis = buildRedis(false);
    getRedis.mockResolvedValue(redis);
    buildTransaction(1);
    await expect(
      withIdempotency(jest.fn().mockRejectedValue(new Error("boom")), {
        service: "lab-service",
      })(event, {}),
    ).rejects.toThrow("boom");
    expect(redis.set).not.toHaveBeenCalled();
  });
});
