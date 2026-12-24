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
  createLabService,
} = require("@healthcare/shared/domain/lab/lab.service");
const { LabOrderStatus, WorkflowStep } = require("@healthcare/shared/enums");

const labOrders = createLabService({
  ensurePatient: lookups.ensurePatientExists,
  ensureBillingEligible: lookups.ensureBillingEligible,
});

const sagaHandlers = createSagaParticipant({
  step: WorkflowStep.LAB,
  forward: (data) => labOrders.create(data),
  compensate: (id) =>
    labOrders.updateStatus(id, { status: LabOrderStatus.CANCELLED }),
});

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...billingHoldHandlers,
  ...sagaHandlers,
});
