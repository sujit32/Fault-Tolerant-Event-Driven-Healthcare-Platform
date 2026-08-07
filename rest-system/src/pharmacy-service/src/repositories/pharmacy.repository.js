const db = require("../config/database");

exports.findByPatientId = async (patientId) => {
  const result = await db.query(
    `SELECT *
     FROM prescriptions
     WHERE patient_id = $1
       AND status != 'CANCELLED'
     ORDER BY start_date DESC`,
    [patientId],
  );

  return result.rows;
};

exports.create = async ({
  patientId,
  medicationName,
  dosage,
  frequency,
  quantity,
  daysSupply,
  startDate,
  prescriberName,
}) => {
  const result = await db.query(
    `INSERT INTO prescriptions
    (
      patient_id,
      medication_name,
      dosage,
      frequency,
      quantity,
      days_supply,
      start_date,
      prescriber_name,
      status
    )
    VALUES
    (
      $1,$2,$3,$4,$5,$6,$7,$8,'ACTIVE'
    )
    RETURNING *`,
    [
      patientId,
      medicationName,
      dosage,
      frequency,
      quantity,
      daysSupply,
      startDate,
      prescriberName,
    ],
  );

  return result.rows[0];
};

exports.dispense = async (id) => {
  const result = await db.query(
    `UPDATE prescriptions
     SET status='FULFILLED',
         updated_at=CURRENT_TIMESTAMP
     WHERE id=$1
     RETURNING *`,
    [id],
  );

  if (!result.rows.length) {
    throw new Error("Prescription not found");
  }

  return result.rows[0];
};
