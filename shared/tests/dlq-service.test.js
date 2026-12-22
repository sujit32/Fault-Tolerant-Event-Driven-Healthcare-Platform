jest.mock("../domain/dlq/dlq.repository");
jest.mock("../clients/pg-pool");

const repository = require("../domain/dlq/dlq.repository");
const { withTransaction } = require("../clients/pg-pool");
const {
  createDlqService,
  serviceFromQueue,
} = require("../domain/dlq/dlq.service");

const ID = "123e4567-e89b-12d3-a456-426614174000";

const row = (overrides = {}) => ({
  id: ID,
  status: "PENDING",
  source_queue: "lab-service.events",
  payload_valid: true,
  payload_raw: '{"eventId":"e","eventType":"patient.created","payload":{}}',
  message_id: "e",
  dedupe_key: "e",
  ...overrides,
});

const publishReplay = jest.fn();
const service = createDlqService({ publishReplay });

beforeEach(() => {
  jest.clearAllMocks();
  withTransaction.mockImplementation((work) => work({ query: jest.fn() }));
  repository.markReplayed.mockResolvedValue({
    id: ID,
    status: "REPLAYED",
    replay_count: 1,
  });
  publishReplay.mockResolvedValue();
});

describe("serviceFromQueue", () => {
  it("maps an events queue to its service and rejects anything else", () => {
    expect(serviceFromQueue("lab-service.events")).toBe("lab-service");
    expect(() => serviceFromQueue("unknown")).toThrow(
      expect.objectContaining({ statusCode: 409 }),
    );
    expect(() => serviceFromQueue(null)).toThrow(
      expect.objectContaining({ statusCode: 409 }),
    );
  });
});

describe("replay", () => {
  it("republishes the original payload to the originating service and marks the row", async () => {
    repository.lockById.mockResolvedValue(row());
    const result = await service.replay(ID);

    expect(publishReplay).toHaveBeenCalledTimes(1);
    const call = publishReplay.mock.calls[0][0];
    expect(call.service).toBe("lab-service");
    expect(call.content.toString()).toBe(row().payload_raw);
    expect(call.messageId).toBe("e");
    expect(call.headers).toEqual({ "x-replayed-from": ID });
    expect(result.status).toBe("REPLAYED");
  });

  it("publishes a corrected payload instead of the stored one", async () => {
    repository.lockById.mockResolvedValue(
      row({ payload_valid: false, payload_raw: "{bad" }),
    );
    await service.replay(ID, {
      payload: { eventId: "n", eventType: "patient.created", payload: {} },
    });
    expect(
      JSON.parse(publishReplay.mock.calls[0][0].content.toString()).eventId,
    ).toBe("n");
  });

  it("refuses an invalid stored payload without a correction", async () => {
    repository.lockById.mockResolvedValue(
      row({ payload_valid: false, payload_raw: "{bad" }),
    );
    await expect(service.replay(ID)).rejects.toMatchObject({ statusCode: 409 });
    expect(publishReplay).not.toHaveBeenCalled();
    expect(repository.markReplayed).not.toHaveBeenCalled();
  });

  it("rejects a correction that is not an object", async () => {
    repository.lockById.mockResolvedValue(row());
    await expect(service.replay(ID, { payload: "text" })).rejects.toMatchObject(
      { statusCode: 400 },
    );
  });

  it.each(["REPLAYED", "DISCARDED", "ARCHIVED"])(
    "only replays PENDING messages (%s)",
    async (status) => {
      repository.lockById.mockResolvedValue(row({ status }));
      await expect(service.replay(ID)).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(publishReplay).not.toHaveBeenCalled();
    },
  );

  it("leaves the row untouched when the publish fails", async () => {
    repository.lockById.mockResolvedValue(row());
    publishReplay.mockRejectedValue(new Error("broker down"));
    await expect(service.replay(ID)).rejects.toThrow("broker down");
    expect(repository.markReplayed).not.toHaveBeenCalled();
  });

  it("validates the id", async () => {
    await expect(service.replay("1")).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});

describe("replayAll", () => {
  it("replays every pending message and reports the ones that fail", async () => {
    const other = "223e4567-e89b-12d3-a456-426614174000";
    repository.pendingIds.mockResolvedValue([ID, other]);
    repository.lockById.mockImplementation((id) =>
      Promise.resolve(
        id === ID
          ? row()
          : row({ id: other, payload_valid: false, payload_raw: "{bad" }),
      ),
    );
    const result = await service.replayAll({ queue: "lab-service.events" });
    expect(repository.pendingIds).toHaveBeenCalledWith({
      queue: "lab-service.events",
      limit: 100,
    });
    expect(result).toMatchObject({ matched: 2, replayed: 1 });
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0].id).toBe(other);
  });
});

describe("list and discard", () => {
  it("validates the status filter and paginates", async () => {
    repository.list.mockResolvedValue([]);
    await expect(service.list({ status: "BOGUS" })).rejects.toMatchObject({
      field: "status",
    });
    await expect(
      service.list({ status: "PENDING", page: "2", limit: "5" }),
    ).resolves.toEqual({ data: [], page: 2, limit: 5 });
    expect(repository.list).toHaveBeenCalledWith({
      status: "PENDING",
      queue: undefined,
      page: 2,
      limit: 5,
      offset: 5,
    });
  });

  it("sums the statistics by status", async () => {
    repository.stats.mockResolvedValue([
      { status: "PENDING", source_queue: "a.events", count: 2 },
      { status: "PENDING", source_queue: "b.events", count: 1 },
      { status: "REPLAYED", source_queue: "a.events", count: 4 },
    ]);
    expect((await service.stats()).byStatus).toEqual({
      PENDING: 3,
      REPLAYED: 4,
    });
  });

  it("discards through the repository and validates the id", async () => {
    repository.markDiscarded.mockResolvedValue({ id: ID, status: "DISCARDED" });
    await expect(service.discard(ID)).resolves.toEqual({
      id: ID,
      status: "DISCARDED",
    });
    await expect(service.discard("nope")).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});
