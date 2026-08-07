const express = require("express");

const billingRoutes = require("./routes/billing.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "billing-service",
  });
});

app.use("/billing", billingRoutes);

app.use(errorHandler);

module.exports = app;
