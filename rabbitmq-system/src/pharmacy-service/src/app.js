const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const {
  createPharmacyRouter,
} = require("@healthcare/shared/http/pharmacy.router");
const {
  createPharmacyService,
} = require("@healthcare/shared/domain/pharmacy/pharmacy.service");

const service = createPharmacyService({
  ensurePatient: lookups.ensurePatientExists,
});

module.exports = createApp({
  name: ServiceName.PHARMACY,
  healthChecks: [() => query("SELECT 1")],
  injectHttpFailures: false,
  registerRoutes: (app) => {
    app.use("/prescriptions", createPharmacyRouter(service));
  },
});
