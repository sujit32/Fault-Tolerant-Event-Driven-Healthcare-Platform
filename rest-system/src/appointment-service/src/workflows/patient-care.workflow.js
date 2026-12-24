const { WorkflowStep } = require("@healthcare/shared/enums");
const { WorkflowError } = require("@healthcare/shared/errors");
const billingClient = require("@healthcare/shared/billing-client");
const patientClient = require("@healthcare/shared/patient-client");
const {
  validatePatientCareRequest,
} = require("@healthcare/shared/domain/saga/saga-request");
const {
  PATIENT_CARE_STEPS,
} = require("@healthcare/shared/domain/saga/saga-definition");
const { buildStepData } = require("@healthcare/shared/domain/saga/step-data");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");
const downstream = require("../clients/downstream.clients");

const appointments = createAppointmentService({
  ensurePatient: async () => {},
  ensureBillingEligible: billingClient.assertEligible,
});

const actions = {
  [WorkflowStep.APPOINTMENT]: (data) => appointments.create(data),
  [WorkflowStep.LAB]: downstream.createLabOrder,
  [WorkflowStep.PRESCRIPTION]: downstream.createPrescription,
  [WorkflowStep.BILLING]: downstream.createBilling,
  [WorkflowStep.NOTIFICATION]: downstream.sendNotification,
};

const runStep = async (step, completedSteps, action) => {
  try {
    const result = await action();
    completedSteps.push(step);
    return result;
  } catch (err) {
    throw new WorkflowError(
      `Workflow failed at ${step}`,
      step,
      completedSteps,
      err,
    );
  }
};

const runPatientCareWorkflow = async (body) => {
  validatePatientCareRequest(body);
  const { patientId } = body;
  const patient = await patientClient.getPatient(patientId);
  const completedSteps = [];
  const results = {};

  for (const { step } of PATIENT_CARE_STEPS) {
    results[step] = await runStep(step, completedSteps, () => {
      const data = buildStepData(step, {
        request: body,
        patientId,
        results,
      });
      return actions[step](
        step === WorkflowStep.NOTIFICATION
          ? {
              ...data,
              recipientEmail: patient.email,
              recipientPhone: patient.phone_number,
            }
          : data,
      );
    });
  }

  return {
    patientId,
    appointment: results[WorkflowStep.APPOINTMENT],
    labOrder: results[WorkflowStep.LAB],
    prescription: results[WorkflowStep.PRESCRIPTION],
    billing: results[WorkflowStep.BILLING],
    notification: results[WorkflowStep.NOTIFICATION],
    completedSteps,
  };
};

module.exports = {
  runPatientCareWorkflow,
};
