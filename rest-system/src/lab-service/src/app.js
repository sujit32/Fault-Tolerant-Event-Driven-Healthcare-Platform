const express = require("express");

const labRoutes = require("./routes/lab.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "lab-service",
  });
});

app.use("/lab-orders", labRoutes);

app.use(errorHandler);

module.exports = app;
