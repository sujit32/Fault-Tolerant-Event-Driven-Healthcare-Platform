const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const {
  createAppointmentRouter,
} = require("@healthcare/shared/http/appointment.router");
const {
  createAppointmentService,
} = require("@healthcare/shared/domain/appointment/appointment.service");

const service = createAppointmentService({
  ensurePatient: lookups.ensurePatientExists,
  ensureBillingEligible: lookups.ensureBillingEligible,
});

module.exports = createApp({
  name: ServiceName.APPOINTMENT,
  healthChecks: [() => query("SELECT 1")],
  injectHttpFailures: false,
  registerRoutes: (app) => {
    app.use("/appointments", createAppointmentRouter(service));
  },
});
