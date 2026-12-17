const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const notificationRoutes = require("./routes/notification.routes");

module.exports = createApp({
  name: ServiceName.NOTIFICATION,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/notifications", notificationRoutes);
  },
});
