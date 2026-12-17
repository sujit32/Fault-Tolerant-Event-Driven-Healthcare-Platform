const { startService } = require("@healthcare/shared/start-service");
const { closePool } = require("@healthcare/shared/pg-pool");
const { ServiceName } = require("@healthcare/shared/enums");
const app = require("./app");

startService({ name: ServiceName.NOTIFICATION, app, closers: [closePool] });
