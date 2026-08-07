const app = require("./app");
const logger = require("@healthcare/shared/logger");
const db = require("./config/database");

const port = process.env.PORT || 3002;

app.listen(port, () => {
  logger.info(`Appointment service running on port ${port}`);
});

process.on("SIGTERM", async () => {
  await db.end();
  process.exit(0);
});
