const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const billingRoutes = require("./routes/billing.routes");

module.exports = createApp({
  name: ServiceName.BILLING,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/billing", billingRoutes);
  },
});
