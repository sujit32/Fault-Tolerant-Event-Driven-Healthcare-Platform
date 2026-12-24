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
  createPharmacyService,
} = require("@healthcare/shared/domain/pharmacy/pharmacy.service");
const { WorkflowStep } = require("@healthcare/shared/enums");

const prescriptions = createPharmacyService({
  ensurePatient: lookups.ensurePatientExists,
});

const sagaHandlers = createSagaParticipant({
  step: WorkflowStep.PRESCRIPTION,
  forward: (data) => prescriptions.create(data),
  compensate: (id) => prescriptions.cancel(id),
});

module.exports = createEventDispatcher({
  ...patientEventHandlers,
  ...sagaHandlers,
});
