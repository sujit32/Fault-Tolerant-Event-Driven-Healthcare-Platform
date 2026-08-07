const db = require("../config/database");

exports.findByPatientId = async (patientId) => {
  const result = await db.query(
    `SELECT *
     FROM billing
     WHERE patient_id = $1
     ORDER BY service_date DESC`,
    [patientId],
  );

  return result.rows;
};

exports.create = async ({
  patientId,
  serviceDate,
  serviceDescription,
  providerName,
  amountCharged,
}) => {
  const result = await db.query(
    `INSERT INTO billing
    (
      patient_id,
      service_date,
      service_description,
      provider_name,
      amount_charged,
      status
    )
    VALUES
    (
      $1,$2,$3,$4,$5,'PENDING'
    )
    RETURNING *`,
    [patientId, serviceDate, serviceDescription, providerName, amountCharged],
  );

  return result.rows[0];
};

exports.updateStatus = async (id, { status, paymentDate, paymentMethod }) => {
  const updateFields = ["status = $1", "updated_at = CURRENT_TIMESTAMP"];

  const values = [status];

  if (paymentDate) {
    updateFields.push(`payment_date = $${values.length + 1}`);
    values.push(paymentDate);
  }

  if (paymentMethod) {
    updateFields.push(`payment_method = $${values.length + 1}`);
    values.push(paymentMethod);
  }

  values.push(id);

  const result = await db.query(
    `UPDATE billing
     SET ${updateFields.join(", ")}
     WHERE id = $${values.length}
     RETURNING *`,
    values,
  );

  if (!result.rows.length) {
    throw new Error("Billing record not found");
  }

  return result.rows[0];
};
