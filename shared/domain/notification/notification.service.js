const repository = require("./notification.repository");
const logger = require("../../utils/logger");
const { NotificationType } = require("../../constants/enums");
const { parsePagination } = require("../db-helpers");
const {
  validateEmail,
  validateEnum,
  validateOptional,
  validatePhoneNumber,
  validateRequiredFields,
  validateUUID,
} = require("../../utils/validation");

const REQUIRED_FIELDS = ["patientId", "type", "message"];
const NOTIFICATION_DEFAULT_LIMIT = 20;

const createNotificationService = ({ ensurePatient }) => ({
  async send(data) {
    validateRequiredFields(data, REQUIRED_FIELDS);
    validateUUID(data.patientId, "patientId");
    validateEnum(data.type, NotificationType, "type");
    validateOptional(data.recipientEmail, validateEmail);
    validateOptional(data.recipientPhone, validatePhoneNumber);
    await ensurePatient(data.patientId);
    const notification = await repository.create(data);
    logger.info(
      { notificationId: notification.id, type: notification.type },
      "Notification sent",
    );
    return notification;
  },

  async getByPatientId(patientId, query) {
    validateUUID(patientId, "patientId");
    const pagination = parsePagination(query, NOTIFICATION_DEFAULT_LIMIT);
    await ensurePatient(patientId);
    const data = await repository.findByPatientId(patientId, pagination);
    return { data, page: pagination.page, limit: pagination.limit };
  },

  async markAsRead(id) {
    validateUUID(id);
    return repository.markAsRead(id);
  },
});

module.exports = {
  createNotificationService,
};
