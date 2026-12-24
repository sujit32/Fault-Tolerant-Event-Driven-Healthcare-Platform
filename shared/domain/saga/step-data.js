const { NotificationType, WorkflowStep } = require("../../constants/enums");
const { stepDefinition } = require("./saga-definition");

const fromRequest = ({ step, request, patientId }) => ({
  ...request[stepDefinition(step).requestKey],
  patientId,
});

const linkedToAppointment = (context) => ({
  ...fromRequest(context),
  appointmentId: context.results[WorkflowStep.APPOINTMENT].id,
});

const BUILDERS = {
  [WorkflowStep.APPOINTMENT]: fromRequest,
  [WorkflowStep.LAB]: linkedToAppointment,
  [WorkflowStep.PRESCRIPTION]: linkedToAppointment,
  [WorkflowStep.BILLING]: ({ request, patientId, results }) => {
    const appointment = results[WorkflowStep.APPOINTMENT];
    return {
      serviceDate: appointment.appointment_date,
      serviceDescription: appointment.appointment_type,
      providerName: appointment.provider_name,
      ...request.billing,
      patientId,
    };
  },
  [WorkflowStep.NOTIFICATION]: ({ patientId, results }) => {
    const appointment = results[WorkflowStep.APPOINTMENT];
    return {
      patientId,
      type: NotificationType.APPOINTMENT_SCHEDULED,
      subject: "Appointment scheduled",
      message: `Your ${appointment.appointment_type} appointment with ${appointment.provider_name} is scheduled`,
    };
  },
};

const buildStepData = (step, context) => BUILDERS[step]({ ...context, step });

module.exports = {
  buildStepData,
};
