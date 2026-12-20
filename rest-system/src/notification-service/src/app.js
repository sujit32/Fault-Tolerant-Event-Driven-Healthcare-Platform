const { createApp } = require("@healthcare/shared/create-app");
const { query } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const patientClient = require("@healthcare/shared/patient-client");
const {
  createNotificationRouter,
} = require("@healthcare/shared/http/notification.router");
const {
  createNotificationService,
} = require("@healthcare/shared/domain/notification/notification.service");

const service = createNotificationService({
  ensurePatient: patientClient.getPatient,
});

module.exports = createApp({
  name: ServiceName.NOTIFICATION,
  healthChecks: [() => query("SELECT 1")],
  registerRoutes: (app) => {
    app.use("/notifications", createNotificationRouter(service));
  },
});
