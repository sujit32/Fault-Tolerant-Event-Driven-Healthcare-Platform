jest.mock("../domain/notification/notification.repository");
jest.mock("../domain/replica/replica.repository");

const notificationRepository = require("../domain/notification/notification.repository");
const replicaRepository = require("../domain/replica/replica.repository");
const {
  EVENT_NOTIFICATIONS,
  notificationEventHandlers,
} = require("../domain/notification/notification-events");
const { EventType, NotificationType } = require("../constants/enums");
const { isRetryableMessageError } = require("../messaging/retry-handler");

const client = { query: jest.fn() };
const PATIENT_ID = "123e4567-e89b-12d3-a456-426614174000";

beforeEach(() => jest.clearAllMocks());

describe("notification event handlers", () => {
  it("has a handler for every notifiable event", () => {
    expect(Object.keys(notificationEventHandlers).sort()).toEqual(
      Object.keys(EVENT_NOTIFICATIONS).sort(),
    );
    Object.values(EVENT_NOTIFICATIONS).forEach((spec) =>
      expect(Object.values(NotificationType)).toContain(spec.type),
    );
  });

  it("creates a notification addressed from the patient replica", async () => {
    replicaRepository.findPatient.mockResolvedValue({
      id: PATIENT_ID,
      email: "a@b.co",
      phone_number: "+15550001111",
    });
    const event = {
      eventId: "e-1",
      eventType: EventType.LAB_RESULT_READY,
      payload: { patient_id: PATIENT_ID, test_name: "Glucose" },
    };
    await notificationEventHandlers[EventType.LAB_RESULT_READY](event, {
      client,
    });
    expect(notificationRepository.create.mock.calls[0][0]).toMatchObject({
      patientId: PATIENT_ID,
      type: NotificationType.LAB_RESULT_READY,
      message: "Your Glucose result is ready",
      recipientEmail: "a@b.co",
      recipientPhone: "+15550001111",
    });
  });

  it("fails with a retryable error while the replica is missing", async () => {
    replicaRepository.findPatient.mockResolvedValue(null);
    const event = {
      eventId: "e-2",
      eventType: EventType.BILLING_PAID,
      payload: { patient_id: PATIENT_ID, amount_charged: "10.00" },
    };
    const error = await notificationEventHandlers[EventType.BILLING_PAID](
      event,
      { client },
    ).catch((err) => err);
    expect(isRetryableMessageError(error)).toBe(true);
    expect(notificationRepository.create).not.toHaveBeenCalled();
  });
});

describe("saga events", () => {
  it("does not notify for changes made by a saga", async () => {
    const client = { query: jest.fn() };
    await notificationEventHandlers[EventType.APPOINTMENT_SCHEDULED](
      { sagaId: "s-1", payload: {} },
      { client },
    );
    expect(client.query).not.toHaveBeenCalled();
  });
});
