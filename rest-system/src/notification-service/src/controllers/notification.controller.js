const notificationService = require("../services/notification.service");

exports.sendNotification = async (req, res, next) => {
  try {
    const notification = await notificationService.sendNotification(req.body);

    res.status(201).json(notification);
  } catch (err) {
    next(err);
  }
};

exports.getNotificationsByPatientId = async (req, res, next) => {
  try {
    const notifications = await notificationService.getNotificationsByPatientId(
      req.params.patientId,
      req.query,
    );

    res.json(notifications);
  } catch (err) {
    next(err);
  }
};

exports.markNotificationAsRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markNotificationAsRead(
      req.params.id,
    );

    res.json(notification);
  } catch (err) {
    next(err);
  }
};
