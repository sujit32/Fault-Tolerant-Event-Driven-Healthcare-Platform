const express = require("express");

const appointmentRoutes = require("./routes/appointment.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "appointment-service",
  });
});

app.use("/appointments", appointmentRoutes);

// Always register this last
app.use(errorHandler);

module.exports = app;
