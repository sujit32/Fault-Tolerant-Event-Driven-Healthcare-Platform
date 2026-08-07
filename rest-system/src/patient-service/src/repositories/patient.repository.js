const db = require("../config/database");

exports.findById = async (id) => {
  const result = await db.query("SELECT * FROM patients WHERE id = $1", [id]);

  if (!result.rows.length) {
    throw new Error("Patient not found");
  }

  return result.rows[0];
};

exports.create = async ({
  firstName,
  lastName,
  email,
  phoneNumber,
  dateOfBirth,
  gender,
}) => {
  const result = await db.query(
    `INSERT INTO patients
(first_name,last_name,email,phone_number,date_of_birth,gender)
VALUES($1,$2,$3,$4,$5,$6)
RETURNING *`,
    [firstName, lastName, email, phoneNumber, dateOfBirth, gender],
  );

  return result.rows[0];
};

exports.update = async (id, data) => {
  // Move your existing UPDATE SQL logic here
};

exports.remove = async (id) => {
  const result = await db.query(
    "DELETE FROM patients WHERE id=$1 RETURNING *",
    [id],
  );

  if (!result.rows.length) {
    throw new Error("Patient not found");
  }

  return result.rows[0];
};

exports.findAll = async ({ page = 1, limit = 10 }) => {
  const offset = (page - 1) * limit;

  const result = await db.query(
    "SELECT * FROM patients ORDER BY created_at DESC LIMIT $1 OFFSET $2",
    [limit, offset],
  );

  return {
    data: result.rows,
    page: Number(page),
    limit: Number(limit),
  };
};
