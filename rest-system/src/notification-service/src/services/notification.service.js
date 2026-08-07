const repository = require("../repositories/notification.repository");
const logger = require("@healthcare/shared/logger");

exports.sendNotification = async (data) => {
  const notification = await repository.create(data);

  logger.info(
    {
      notificationId: notification.id,
      type: notification.type,
    },
    "Notification sent",
  );

  return notification;
};

exports.getNotificationsByPatientId = async (patientId, query) => {
  return repository.findByPatientId(patientId, query);
};

exports.markNotificationAsRead = async (id) => {
  return repository.markAsRead(id);
};
