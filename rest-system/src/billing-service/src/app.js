const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createBillingRouter,
} = require("@healthcare/shared/http/billing.router");
const {
  createBillingService,
} = require("@healthcare/shared/domain/billing/billing.service");

const service = createBillingService({
  ensurePatient: patientClient.getPatient,
});

module.exports = createApp({
  name: ServiceName.BILLING,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/billing", createBillingRouter(service));
  },
});
