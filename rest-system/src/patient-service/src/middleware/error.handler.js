const logger = require("@healthcare/shared/logger");

module.exports = (err, req, res, next) => {
  logger.error(err);

  res.status(500).json({
    error: err.message,
  });
};
