const logger = require("@healthcare/shared/logger");

module.exports = (req, res, next) => {
  logger.info(
    {
      method: req.method,
      path: req.originalUrl,
    },
    "Incoming request",
  );

  next();
};
