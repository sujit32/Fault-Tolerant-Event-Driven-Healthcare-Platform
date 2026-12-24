const {
  createEventDispatcher,
} = require("@healthcare/shared/event-dispatcher");
const {
  createSagaParticipant,
} = require("@healthcare/shared/domain/saga/participant");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const {
  patientEventHandlers,
} = require("@healthcare/shared/domain/replica/replica-handlers");
const {
  notificationEventHandlers,
} = require("@healthcare/shared/domain/notification/notification-events");
const {
  createNotificationService,
} = require("@healthcare/shared/domain/notification/notification.service");
const { NotificationType, WorkflowStep } = require("@healthcare/shared/enums");

const notifications = createNotificationService({
  ensurePatient: lookups.ensurePatientExists,
});

const sendToPatient = async (data) => {
  const patient = await lookups.ensurePatientExists(data.patientId);
  return notifications.send({
    ...data,
    recipientEmail: patient.email,
    recipientPhone: patient.phone_number,
  });
};

const sagaHandlers = createSagaParticipant({
  step: WorkflowStep.NOTIFICATION,
  forward: sendToPatient,
  compensate: (id, { patientId }) =>
    sendToPatient({
      patientId,
      type: NotificationType.SYSTEM_ALERT,
      subject: "Appointment not completed",
      message:
        "Your earlier appointment request could not be completed and has been cancelled",
    }),
});

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...notificationEventHandlers,
  ...sagaHandlers,
});
