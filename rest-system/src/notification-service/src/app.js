const express = require("express");

const notificationRoutes = require("./routes/notification.routes");
const errorHandler = require("./middleware/error.handler");

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    service: "notification-service",
  });
});

app.use("/notifications", notificationRoutes);

app.use(errorHandler);

module.exports = app;
