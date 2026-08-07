const logger = require("@healthcare/shared/logger");

module.exports = (err, req, res, next) => {
  logger.error(
    {
      message: err.message,
      stack: err.stack,
    },
    "Unhandled Error",
  );

  res.status(500).json({
    error: err.message || "Internal Server Error",
  });
};
