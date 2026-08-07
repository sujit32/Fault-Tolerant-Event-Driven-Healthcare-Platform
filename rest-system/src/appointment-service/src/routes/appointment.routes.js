const router = require("express").Router();

const controller = require("../controllers/appointment.controller");

router.get("/patient/:patientId", controller.getAppointmentsByPatientId);

router.post("/", controller.createAppointment);

router.put("/:id/status", controller.updateAppointmentStatus);

router.delete("/:id", controller.cancelAppointment);

module.exports = router;
