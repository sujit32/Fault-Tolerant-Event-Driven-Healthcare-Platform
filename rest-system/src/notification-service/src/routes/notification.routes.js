const router = require("express").Router();

const controller = require("../controllers/notification.controller");

router.post("/", controller.sendNotification);

router.get("/patient/:patientId", controller.getNotificationsByPatientId);

router.put("/:id/read", controller.markNotificationAsRead);

module.exports = router;
