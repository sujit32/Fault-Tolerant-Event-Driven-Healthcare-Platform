const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createPharmacyRouter,
} = require("@healthcare/shared/http/pharmacy.router");
const {
  createPharmacyService,
} = require("@healthcare/shared/domain/pharmacy/pharmacy.service");

const service = createPharmacyService({
  ensurePatient: patientClient.getPatient,
});

module.exports = createApp({
  name: ServiceName.PHARMACY,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/prescriptions", createPharmacyRouter(service));
  },
});
