const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const { createLabRouter } = require("@healthcare/shared/http/lab.router");
const {
  createLabService,
} = require("@healthcare/shared/domain/lab/lab.service");

const service = createLabService({
  ensurePatient: lookups.ensurePatientExists,
  ensureBillingEligible: lookups.ensureBillingEligible,
});

module.exports = createApp({
  name: ServiceName.LAB,
  healthChecks: [() => query("SELECT 1")],
  injectHttpFailures: false,
  registerRoutes: (app) => {
    app.use("/lab-orders", createLabRouter(service));
  },
});
