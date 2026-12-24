const {
  createEventDispatcher,
} = require("@healthcare/shared/event-dispatcher");
const {
  createSagaParticipant,
} = require("@healthcare/shared/domain/saga/participant");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const {
  billingHoldHandlers,
  patientEventHandlers,
} = require("@healthcare/shared/domain/replica/replica-handlers");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");
const { WorkflowStep } = require("@healthcare/shared/enums");

const appointments = createAppointmentService({
  ensurePatient: lookups.ensurePatientExists,
  ensureBillingEligible: lookups.ensureBillingEligible,
});

const sagaHandlers = createSagaParticipant({
  step: WorkflowStep.APPOINTMENT,
  forward: (data) => appointments.create(data),
  compensate: (id) => appointments.cancel(id),
});

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...billingHoldHandlers,
  ...sagaHandlers,
});
