const { buildDlqRecord, sourceQueueFrom } = require("../messaging/dlq-message");

const deliver = (content, properties = {}) => ({
  content: Buffer.from(content),
  properties: { headers: {}, ...properties },
  fields: { routingKey: "healthcare.dlq" },
});

const rejectedDeath = (queue, routingKey = "patient.created") => ({
  reason: "rejected",
  queue,
  exchange: "healthcare.retry",
  "routing-keys": [routingKey],
  count: 1,
  time: new Date("2026-12-20T10:00:00Z"),
});

describe("sourceQueueFrom", () => {
  it("uses the rejected death entry of an events queue", () => {
    const headers = {
      "x-first-death-queue": "lab-service.retry.1",
      "x-death": [
        { reason: "expired", queue: "lab-service.retry.5" },
        rejectedDeath("lab-service.events"),
      ],
    };
    expect(sourceQueueFrom(headers)).toBe("lab-service.events");
  });

  it("falls back to the first death queue, mapping a retry queue to its events queue", () => {
    expect(
      sourceQueueFrom({ "x-first-death-queue": "billing-service.retry.3" }),
    ).toBe("billing-service.events");
    expect(
      sourceQueueFrom({ "x-first-death-queue": "lab-service.events" }),
    ).toBe("lab-service.events");
    expect(sourceQueueFrom({})).toBeNull();
  });
});

describe("buildDlqRecord", () => {
  it("describes a message that ran out of retries", () => {
    const event = {
      eventId: "e-1",
      eventType: "patient.created",
      payload: { id: "p" },
    };
    const record = buildDlqRecord(
      deliver(JSON.stringify(event), {
        messageId: "e-1",
        headers: {
          "x-retry-count": 5,
          "x-last-error": "Injected failure",
          "x-death": [rejectedDeath("lab-service.events")],
        },
      }),
    );
    expect(record).toMatchObject({
      dedupeKey: "e-1",
      messageId: "e-1",
      sourceQueue: "lab-service.events",
      routingKey: "patient.created",
      eventType: "patient.created",
      payloadValid: true,
      retryCount: 5,
      errorMessage: "Injected failure",
    });
    expect(JSON.parse(record.payload)).toEqual(event);
    expect(JSON.parse(record.headers)["x-death"][0].time).toBe(
      "2026-12-20T10:00:00.000Z",
    );
  });

  it("stores an unparseable message as written and says why", () => {
    const record = buildDlqRecord(
      deliver("{not json", {
        headers: {
          "x-death": [
            rejectedDeath(
              "appointment-service.events",
              "appointment-service.events",
            ),
          ],
        },
      }),
    );
    expect(record).toMatchObject({
      sourceQueue: "appointment-service.events",
      payloadRaw: "{not json",
      payloadValid: false,
      payload: null,
      eventType: null,
      retryCount: 0,
      errorMessage: "Payload is not valid JSON",
    });
  });

  it("gives the same dedupe key to the same content and queue, and different keys otherwise", () => {
    const build = (body, queue) =>
      buildDlqRecord(
        deliver(body, { headers: { "x-death": [rejectedDeath(queue)] } }),
      ).dedupeKey;
    expect(build("{x", "lab-service.events")).toBe(
      build("{x", "lab-service.events"),
    );
    expect(build("{x", "lab-service.events")).not.toBe(
      build("{y", "lab-service.events"),
    );
    expect(build("{x", "lab-service.events")).not.toBe(
      build("{x", "billing-service.events"),
    );
    expect(build("{x", "lab-service.events")).toHaveLength(64);
  });

  it("keeps NUL bytes out of the stored text and flags the payload invalid", () => {
    const record = buildDlqRecord({
      ...deliver("x"),
      content: Buffer.from([0x7b, 0x00, 0x7d]),
    });
    expect(record.payloadRaw).not.toContain("\u0000");
    expect(record.payloadValid).toBe(false);
    expect(record.payload).toBeNull();
  });

  it("keeps valid JSON with an escaped NUL replayable but out of the JSONB column", () => {
    const text = String.raw`{"a":"b\u0000c"}`;
    const record = buildDlqRecord(deliver(text));
    expect(record.payloadValid).toBe(true);
    expect(record.payloadRaw).toBe(text);
    expect(record.payload).toBeNull();
  });

  it("reports retries exhausted when a valid payload has no recorded error", () => {
    const record = buildDlqRecord(
      deliver('{"eventId":"1","eventType":"x","payload":{}}', {
        messageId: "1",
      }),
    );
    expect(record.errorMessage).toBe(
      "Failed after the maximum number of retries",
    );
  });
});
