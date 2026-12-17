const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientRoutes = require("./routes/patient.routes");

module.exports = createApp({
  name: ServiceName.PATIENT,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/patients", patientRoutes);
  },
});
