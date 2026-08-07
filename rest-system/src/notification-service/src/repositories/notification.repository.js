const db = require("../config/database");

exports.create = async ({
  patientId,
  type,
  subject,
  message,
  recipientEmail,
  recipientPhone,
}) => {
  const result = await db.query(
    `INSERT INTO notifications
    (
      patient_id,
      type,
      subject,
      message,
      recipient_email,
      recipient_phone,
      status
    )
    VALUES
    (
      $1,$2,$3,$4,$5,$6,'SENT'
    )
    RETURNING *`,
    [patientId, type, subject, message, recipientEmail, recipientPhone],
  );

  return result.rows[0];
};

exports.findByPatientId = async (patientId, { page = 1, limit = 20 }) => {
  const offset = (page - 1) * limit;

  const result = await db.query(
    `SELECT *
     FROM notifications
     WHERE patient_id = $1
     ORDER BY sent_at DESC
     LIMIT $2 OFFSET $3`,
    [patientId, limit, offset],
  );

  return {
    data: result.rows,
    page: Number(page),
    limit: Number(limit),
  };
};

exports.markAsRead = async (id) => {
  const result = await db.query(
    `UPDATE notifications
     SET read_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [id],
  );

  if (!result.rows.length) {
    throw new Error("Notification not found");
  }

  return result.rows[0];
};
