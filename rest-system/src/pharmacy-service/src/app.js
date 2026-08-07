const express = require("express");

const pharmacyRoutes = require("./routes/pharmacy.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "pharmacy-service",
  });
});

app.use("/prescriptions", pharmacyRoutes);

app.use(errorHandler);

module.exports = app;
