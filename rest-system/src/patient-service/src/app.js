const express = require("express");

const patientRoutes = require("./routes/patient.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

// Health Check
app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "patient-service",
  });
});

// Patient Routes
app.use("/patients", patientRoutes);

// Error Middleware (must be the last middleware)
app.use(errorHandler);

module.exports = app;
