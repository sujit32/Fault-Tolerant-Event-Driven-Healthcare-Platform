const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const {
  createPatientRouter,
} = require("@healthcare/shared/http/patient.router");
const {
  createPatientService,
} = require("@healthcare/shared/domain/patient/patient.service");

const service = createPatientService();

module.exports = createApp({
  name: ServiceName.PATIENT,
  healthChecks: [() => query("SELECT 1")],
  injectHttpFailures: false,
  registerRoutes: (app) => {
    app.use("/patients", createPatientRouter(service));
  },
});
