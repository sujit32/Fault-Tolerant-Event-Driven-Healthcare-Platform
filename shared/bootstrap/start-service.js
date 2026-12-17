const logger = require("../utils/logger");
const { TIMEOUT_CONFIG } = require("../constants/config");

const startService = ({
  name,
  app,
  port = Number(process.env.PORT),
  closers = [],
}) => {
  logger.setBindings({ service: name });

  const server = app.listen(port, () => {
    logger.info({ port }, "Service listening");
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");
    const forceExit = setTimeout(
      () => process.exit(1),
      TIMEOUT_CONFIG.SHUTDOWN,
    );
    forceExit.unref();
    server.close();
    await Promise.allSettled(closers.map((close) => close()));
    process.exit(0);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (err) =>
    logger.error({ err }, "Unhandled rejection"),
  );
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception");
    process.exit(1);
  });

  return server;
};

module.exports = {
  startService,
};
