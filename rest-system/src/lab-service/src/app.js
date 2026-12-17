const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const labRoutes = require("./routes/lab.routes");

module.exports = createApp({
  name: ServiceName.LAB,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/lab-orders", labRoutes);
  },
});
