const app = require("./app");
const logger = require("@healthcare/shared/logger");
const db = require("./config/database");
const redisClient = require("./config/redis");

const port = process.env.PORT || 3001;

app.listen(port, () => {
  logger.info(`Patient service running on port ${port}`);
});

process.on("SIGTERM", async () => {
  await db.end();
  await redisClient.quit();
  process.exit(0);
});
