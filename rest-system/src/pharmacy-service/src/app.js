const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const pharmacyRoutes = require("./routes/pharmacy.routes");

module.exports = createApp({
  name: ServiceName.PHARMACY,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/prescriptions", pharmacyRoutes);
  },
});
