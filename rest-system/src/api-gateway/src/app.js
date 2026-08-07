const express = require("express");

const gatewayRoutes = require("./routes/gateway.routes");
const loggerHandler = require("./middleware/logger.handler");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.use(loggerHandler);

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "api-gateway",
  });
});

app.use(gatewayRoutes);

app.use(errorHandler);

module.exports = app;
