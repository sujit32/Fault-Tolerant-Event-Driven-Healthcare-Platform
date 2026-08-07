const db = require("../config/database");

exports.findByPatientId = async (patientId) => {
  const result = await db.query(
    `SELECT *
     FROM lab_orders
     WHERE patient_id = $1
     ORDER BY ordered_date DESC`,
    [patientId],
  );

  return result.rows;
};

exports.create = async ({
  patientId,
  testName,
  specimenType,
  testDescription,
}) => {
  const result = await db.query(
    `INSERT INTO lab_orders
    (
      patient_id,
      test_name,
      specimen_type,
      test_description,
      status
    )
    VALUES
    (
      $1,$2,$3,$4,'ORDERED'
    )
    RETURNING *`,
    [patientId, testName, specimenType, testDescription],
  );

  return result.rows[0];
};

exports.updateStatus = async (id, { status, results }) => {
  const updateFields = ["status = $1", "updated_at = CURRENT_TIMESTAMP"];

  const values = [status];

  if (results) {
    updateFields.push(`results = $${values.length + 1}`);
    values.push(results);
  }

  values.push(id);

  const result = await db.query(
    `UPDATE lab_orders
     SET ${updateFields.join(", ")}
     WHERE id = $${values.length}
     RETURNING *`,
    values,
  );

  if (!result.rows.length) {
    throw new Error("Lab order not found");
  }

  return result.rows[0];
};
