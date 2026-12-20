const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const billingClient = require("@healthcare/shared/billing-client");
const { createLabRouter } = require("@healthcare/shared/http/lab.router");
const {
  createLabService,
} = require("@healthcare/shared/domain/lab/lab.service");

const service = createLabService({
  ensurePatient: patientClient.getPatient,
  ensureBillingEligible: billingClient.assertEligible,
});

module.exports = createApp({
  name: ServiceName.LAB,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/lab-orders", createLabRouter(service));
  },
});
