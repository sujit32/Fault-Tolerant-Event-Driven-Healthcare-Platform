const { NotificationType, WorkflowStep } = require("@healthcare/shared/enums");
const { WorkflowError } = require("@healthcare/shared/errors");
const billingClient = require("@healthcare/shared/billing-client");
const patientClient = require("@healthcare/shared/patient-client");
const {
  validateRequiredFields,
  validateUUID,
} = require("@healthcare/shared/validation");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");
const downstream = require("../clients/downstream.clients");

const appointments = createAppointmentService({
  ensurePatient: async () => {},
  ensureBillingEligible: billingClient.assertEligible,
});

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
  validateRequiredFields(body, [
    "patientId",
    "appointment",
    "prescription",
    "billing",
  ]);
  validateUUID(body.patientId, "patientId");
  const { patientId, appointment, prescription, billing } = body;

  const patient = await patientClient.getPatient(patientId);
  const completedSteps = [];

  const createdAppointment = await runStep(
    WorkflowStep.APPOINTMENT,
    completedSteps,
    () => appointments.create({ ...appointment, patientId }),
  );

  const createdPrescription = await runStep(
    WorkflowStep.PRESCRIPTION,
    completedSteps,
    () => downstream.createPrescription({ ...prescription, patientId }),
  );

  const createdBilling = await runStep(
    WorkflowStep.BILLING,
    completedSteps,
    () =>
      downstream.createBilling({
        serviceDate: createdAppointment.appointment_date,
        serviceDescription: createdAppointment.appointment_type,
        providerName: createdAppointment.provider_name,
        ...billing,
        patientId,
      }),
  );

  const notification = await runStep(
    WorkflowStep.NOTIFICATION,
    completedSteps,
    () =>
      downstream.sendNotification({
        patientId,
        type: NotificationType.APPOINTMENT_SCHEDULED,
        subject: "Appointment scheduled",
        message: `Your ${createdAppointment.appointment_type} appointment with ${createdAppointment.provider_name} is scheduled`,
        recipientEmail: patient.email,
        recipientPhone: patient.phone_number,
      }),
  );

  return {
    patientId,
    appointment: createdAppointment,
    prescription: createdPrescription,
    billing: createdBilling,
    notification,
    completedSteps,
  };
};

module.exports = {
  runPatientCareWorkflow,
};
