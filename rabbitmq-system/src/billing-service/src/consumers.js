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
  createBillingService,
} = require("@healthcare/shared/domain/billing/billing.service");
const { BillingStatus, WorkflowStep } = require("@healthcare/shared/enums");

const billing = createBillingService({
  ensurePatient: lookups.ensurePatientExists,
});

const sagaHandlers = createSagaParticipant({
  step: WorkflowStep.BILLING,
  forward: (data) => billing.create(data),
  compensate: (id) =>
    billing.updateStatus(id, { status: BillingStatus.CANCELLED }),
});

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...sagaHandlers,
});
