const logger = require("@healthcare/shared/logger");

module.exports = (err, req, res, next) => {
  logger.error(
    {
      message: err.message,
      stack: err.stack,
    },
    "Unhandled Error",
  );

  if (err.response?.status === 404) {
    return res.status(404).json({
      error: "Patient not found",
    });
  }

  res.status(500).json({
    error: err.message || "Internal Server Error",
  });
};
