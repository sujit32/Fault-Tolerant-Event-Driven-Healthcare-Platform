const app = require("./app");
const logger = require("@healthcare/shared/logger");

const port = process.env.PORT || 8000;

app.listen(port, () => {
  logger.info(`API Gateway running on port ${port}`);
});

process.on("SIGTERM", () => {
  process.exit(0);
});
