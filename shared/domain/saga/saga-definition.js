const {
  SagaMessageType,
  ServiceName,
  WorkflowStep,
} = require("../../constants/enums");

const PATIENT_CARE_STEPS = Object.freeze([
  {
    step: WorkflowStep.APPOINTMENT,
    service: ServiceName.APPOINTMENT,
    requestType: SagaMessageType.APPOINTMENT_REQUESTED,
    compensateType: SagaMessageType.APPOINTMENT_CANCEL,
    requestKey: "appointment",
  },
  {
    step: WorkflowStep.LAB,
    service: ServiceName.LAB,
    requestType: SagaMessageType.LAB_REQUESTED,
    compensateType: SagaMessageType.LAB_CANCEL,
    requestKey: "labOrder",
  },
  {
    step: WorkflowStep.PRESCRIPTION,
    service: ServiceName.PHARMACY,
    requestType: SagaMessageType.PRESCRIPTION_REQUESTED,
    compensateType: SagaMessageType.PRESCRIPTION_CANCEL,
    requestKey: "prescription",
  },
  {
    step: WorkflowStep.BILLING,
    service: ServiceName.BILLING,
    requestType: SagaMessageType.BILLING_REQUESTED,
    compensateType: SagaMessageType.BILLING_CANCEL,
    requestKey: "billing",
  },
  {
    step: WorkflowStep.NOTIFICATION,
    service: ServiceName.NOTIFICATION,
    requestType: SagaMessageType.NOTIFICATION_REQUESTED,
    compensateType: SagaMessageType.NOTIFICATION_CORRECT,
  },
]);

const stepDefinition = (step) =>
  PATIENT_CARE_STEPS.find((definition) => definition.step === step);

module.exports = {
  PATIENT_CARE_STEPS,
  stepDefinition,
};
