const {
  createEvent,
  deserializeMessage,
  serializeMessage,
} = require("../utils/message-utils");
const { EventType } = require("../constants/enums");
const { MessageProcessingError } = require("../constants/errors");

describe("message-utils", () => {
  it("round trips an event envelope", () => {
    const event = createEvent({
      eventType: EventType.PATIENT_CREATED,
      aggregateId: "p-1",
      payload: { name: "A" },
    });
    expect(deserializeMessage(serializeMessage(event))).toEqual(event);
    expect(event.idempotencyKey).toBe(event.eventId);
    expect(event.correlationId).toBeTruthy();
  });

  it("flags invalid JSON as non retryable", () => {
    expect(() => deserializeMessage(Buffer.from("{not json"))).toThrow(
      expect.objectContaining({ retryable: false }),
    );
  });

  it("flags an incomplete envelope as non retryable", () => {
    expect(() => deserializeMessage(Buffer.from('{"eventId":"1"}'))).toThrow(
      MessageProcessingError,
    );
  });
});
