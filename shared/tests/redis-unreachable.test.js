process.env.REDIS_HOST = "127.0.0.1";
process.env.REDIS_PORT = "1";

jest.mock("../clients/pg-pool");

const { withTransaction } = require("../clients/pg-pool");
const { closeRedis } = require("../clients/redis-client");
const { withIdempotency } = require("../messaging/idempotent-handler");

afterAll(closeRedis);

describe("idempotency with Redis unreachable", () => {
  it("falls back to the database without waiting for a connection", async () => {
    withTransaction.mockImplementation((work) =>
      work({ query: jest.fn().mockResolvedValue({ rowCount: 1 }) }),
    );
    const handler = jest.fn().mockResolvedValue();
    const startedAt = Date.now();

    await withIdempotency(handler, { service: "lab-service" })(
      { eventId: "e-1", eventType: "patient.created", payload: {} },
      {},
    );

    expect(handler).toHaveBeenCalledTimes(1);
    expect(Date.now() - startedAt).toBeLessThan(2000);
  });
});
