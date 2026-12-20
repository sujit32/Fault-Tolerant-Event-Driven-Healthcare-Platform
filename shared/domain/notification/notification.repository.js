const { query } = require("../../clients/pg-pool");
const { firstRow, insertRow } = require("../db-helpers");

const RESOURCE = "Notification";

const COLUMNS = {
  patientId: "patient_id",
  type: "type",
  subject: "subject",
  message: "message",
  recipientEmail: "recipient_email",
  recipientPhone: "recipient_phone",
};

const create = (data, executor) =>
  insertRow({ table: "notifications", columnMap: COLUMNS, data, executor });

const findByPatientId = async (patientId, { limit, offset }) => {
  const result = await query(
    "SELECT * FROM notifications WHERE patient_id = $1 ORDER BY sent_at DESC, id LIMIT $2 OFFSET $3",
    [patientId, limit, offset],
  );
  return result.rows;
};

const markAsRead = async (id) =>
  firstRow(
    await query(
      "UPDATE notifications SET read_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
      [id],
    ),
    RESOURCE,
  );

module.exports = {
  create,
  findByPatientId,
  markAsRead,
};
