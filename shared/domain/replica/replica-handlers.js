const repository = require("./replica.repository");
const { EventType } = require("../../constants/enums");

const executorFor = (client) => (text, values) => client.query(text, values);

const handlePatientEvent = async (event, { client }) => {
  const patient = event.payload;
  await repository.upsertPatient(
    {
      id: patient.id,
      firstName: patient.first_name,
      lastName: patient.last_name,
      email: patient.email,
      phoneNumber: patient.phone_number,
      status: patient.status,
      updatedAt: event.timestamp,
    },
    executorFor(client),
  );
};

const handleBillingHoldEvent = async (event, { client }) => {
  await repository.setBillingHold(
    event.payload.patient_id,
    event.eventType === EventType.BILLING_HOLD_PLACED,
    event.timestamp,
    executorFor(client),
  );
};

const patientEventHandlers = {
  [EventType.PATIENT_CREATED]: handlePatientEvent,
  [EventType.PATIENT_UPDATED]: handlePatientEvent,
};

const billingHoldHandlers = {
  [EventType.BILLING_HOLD_PLACED]: handleBillingHoldEvent,
  [EventType.BILLING_HOLD_RELEASED]: handleBillingHoldEvent,
};

module.exports = {
  patientEventHandlers,
  billingHoldHandlers,
};
