const proxy = require("../proxy/proxy");
const logger = require("@healthcare/shared/logger");

proxy.on("error", (err, req, res) => {
  logger.error(
    {
      message: err.message,
      stack: err.stack,
    },
    "Proxy Error",
  );

  if (!res.headersSent) {
    res.status(503).json({
      error: "Service unavailable",
    });
  }
});

module.exports = (err, req, res, next) => {
  logger.error(err);

  res.status(500).json({
    error: err.message || "Internal Server Error",
  });
};
