const notificationRepository = require("./notification.repository");
const replicaRepository = require("../replica/replica.repository");
const { EventType, NotificationType } = require("../../constants/enums");
const { MessageProcessingError } = require("../../constants/errors");

const EVENT_NOTIFICATIONS = {
  [EventType.APPOINTMENT_SCHEDULED]: {
    type: NotificationType.APPOINTMENT_SCHEDULED,
    subject: "Appointment scheduled",
    message: (payload) =>
      `Your ${payload.appointment_type} appointment with ${payload.provider_name} is scheduled`,
  },
  [EventType.APPOINTMENT_CANCELLED]: {
    type: NotificationType.APPOINTMENT_CANCELLED,
    subject: "Appointment cancelled",
    message: (payload) =>
      `Your ${payload.appointment_type} appointment was cancelled`,
  },
  [EventType.LAB_RESULT_READY]: {
    type: NotificationType.LAB_RESULT_READY,
    subject: "Lab result ready",
    message: (payload) => `Your ${payload.test_name} result is ready`,
  },
  [EventType.PRESCRIPTION_DISPENSED]: {
    type: NotificationType.PRESCRIPTION_READY,
    subject: "Prescription ready",
    message: (payload) =>
      `Your prescription for ${payload.medication_name} is ready`,
  },
  [EventType.BILLING_PAID]: {
    type: NotificationType.BILLING_UPDATED,
    subject: "Payment received",
    message: (payload) => `Payment of ${payload.amount_charged} was received`,
  },
};

const buildHandler =
  (spec) =>
  async (event, { client }) => {
    if (event.sagaId) {
      return;
    }
    const executor = (text, values) => client.query(text, values);
    const payload = event.payload;
    const patient = await replicaRepository.findPatient(
      payload.patient_id,
      executor,
    );
    if (!patient) {
      throw new MessageProcessingError(
        "Patient replica not available yet",
        event.eventId,
        true,
      );
    }
    await notificationRepository.create(
      {
        patientId: patient.id,
        type: spec.type,
        subject: spec.subject,
        message: spec.message(payload),
        recipientEmail: patient.email,
        recipientPhone: patient.phone_number,
      },
      executor,
    );
  };

const notificationEventHandlers = Object.fromEntries(
  Object.entries(EVENT_NOTIFICATIONS).map(([eventType, spec]) => [
    eventType,
    buildHandler(spec),
  ]),
);

module.exports = {
  EVENT_NOTIFICATIONS,
  notificationEventHandlers,
};
