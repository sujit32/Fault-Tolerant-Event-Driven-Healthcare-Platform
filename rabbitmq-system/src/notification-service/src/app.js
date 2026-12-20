const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const lookups = require("@healthcare/shared/domain/replica/replica-lookups");
const {
  createNotificationRouter,
} = require("@healthcare/shared/http/notification.router");
const {
  createNotificationService,
} = require("@healthcare/shared/domain/notification/notification.service");

const service = createNotificationService({
  ensurePatient: lookups.ensurePatientExists,
});

module.exports = createApp({
  name: ServiceName.NOTIFICATION,
  healthChecks: [() => query("SELECT 1")],
  injectHttpFailures: false,
  registerRoutes: (app) => {
    app.use("/notifications", createNotificationRouter(service));
  },
});
