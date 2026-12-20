jest.mock("../clients/pg-pool");

const { withTransaction } = require("../clients/pg-pool");
const { publishPendingBatch } = require("../messaging/outbox-relay");
const { ExchangeName } = require("../messaging/topology");

const row = (id, routingKey = "patient.created") => ({
  id,
  routing_key: routingKey,
  event: {
    correlationId: "c",
    timestamp: "2026-12-19T10:00:00.000Z",
    eventId: id,
  },
});

const buildClient = (rows) => ({
  query: jest
    .fn()
    .mockImplementation((text) =>
      Promise.resolve(text.startsWith("SELECT") ? { rows } : { rowCount: 0 }),
    ),
});

beforeEach(() => jest.clearAllMocks());

describe("publishPendingBatch", () => {
  it("publishes pending rows in order and marks them published", async () => {
    const client = buildClient([row("1"), row("2", "billing.paid")]);
    withTransaction.mockImplementation((work) => work(client));
    const publisher = { publishRaw: jest.fn().mockResolvedValue() };

    await expect(publishPendingBatch(publisher)).resolves.toBe(2);

    expect(publisher.publishRaw.mock.calls.map((call) => call[1])).toEqual([
      "patient.created",
      "billing.paid",
    ]);
    expect(publisher.publishRaw.mock.calls[0][0]).toBe(ExchangeName.EVENTS);
    expect(client.query.mock.calls[1][1]).toEqual([["1", "2"]]);
  });

  it("does nothing when there is nothing to publish", async () => {
    const client = buildClient([]);
    withTransaction.mockImplementation((work) => work(client));
    const publisher = { publishRaw: jest.fn() };
    await expect(publishPendingBatch(publisher)).resolves.toBe(0);
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("keeps the rows that were published before a failure and rethrows", async () => {
    const client = buildClient([row("1"), row("2"), row("3")]);
    withTransaction.mockImplementation((work) => work(client));
    const publisher = {
      publishRaw: jest
        .fn()
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(new Error("broker down")),
    };

    await expect(publishPendingBatch(publisher)).rejects.toThrow("broker down");

    expect(publisher.publishRaw).toHaveBeenCalledTimes(2);
    expect(client.query.mock.calls[1][1]).toEqual([["1"]]);
  });

  it("marks nothing when the first publish fails", async () => {
    const client = buildClient([row("1")]);
    withTransaction.mockImplementation((work) => work(client));
    const publisher = {
      publishRaw: jest.fn().mockRejectedValue(new Error("broker down")),
    };
    await expect(publishPendingBatch(publisher)).rejects.toThrow("broker down");
    expect(client.query).toHaveBeenCalledTimes(1);
  });
});
