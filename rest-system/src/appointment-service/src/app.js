const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const billingClient = require("@healthcare/shared/billing-client");
const {
  createAppointmentRouter,
} = require("@healthcare/shared/http/appointment.router");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");
const workflowRoutes = require("./routes/workflow.routes");
const service = createAppointmentService({
  ensurePatient: patientClient.getPatient,
  ensureBillingEligible: billingClient.assertEligible,
});

module.exports = createApp({
  name: ServiceName.APPOINTMENT,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/appointments", createAppointmentRouter(service));
    app.use("/workflows", workflowRoutes);
  },
});
