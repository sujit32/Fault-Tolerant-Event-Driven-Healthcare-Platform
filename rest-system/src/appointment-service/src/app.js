const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const appointmentRoutes = require("./routes/appointment.routes");
const workflowRoutes = require("./routes/workflow.routes");

module.exports = createApp({
  name: ServiceName.APPOINTMENT,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/appointments", appointmentRoutes);
    app.use("/workflows", workflowRoutes);
  },
});
