const router = require("express").Router();

const proxy = require("../proxy/proxy");
const services = require("../config/services");

router.use("/patients", (req, res) =>
  proxy.web(req, res, { target: services.patients }),
);

router.use("/appointments", (req, res) =>
  proxy.web(req, res, { target: services.appointments }),
);

router.use("/lab-orders", (req, res) =>
  proxy.web(req, res, { target: services.lab }),
);

router.use("/prescriptions", (req, res) =>
  proxy.web(req, res, { target: services.pharmacy }),
);

router.use("/billing", (req, res) =>
  proxy.web(req, res, { target: services.billing }),
);

router.use("/notifications", (req, res) =>
  proxy.web(req, res, { target: services.notifications }),
);

module.exports = router;
