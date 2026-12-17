const { v4: uuidv4 } = require("uuid");
const { HttpHeader } = require("../constants/enums");
const { runWithContext } = require("../utils/request-context");

const assignCorrelationId = (req, res, next) => {
  req.correlationId = req.get(HttpHeader.CORRELATION_ID) || uuidv4();
  res.setHeader(HttpHeader.CORRELATION_ID, req.correlationId);
  next();
};

const bindCorrelationContext = (req, res, next) => {
  runWithContext({ correlationId: req.correlationId }, next);
};

module.exports = {
  assignCorrelationId,
  bindCorrelationContext,
};
