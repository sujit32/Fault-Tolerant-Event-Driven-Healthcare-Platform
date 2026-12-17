const { query } = require("../../clients/pg-pool");
const { firstRow, insertRow, updateById } = require("../db-helpers");

const RESOURCE = "Patient";

const COLUMNS = {
  firstName: "first_name",
  lastName: "last_name",
  email: "email",
  phoneNumber: "phone_number",
  dateOfBirth: "date_of_birth",
  gender: "gender",
  addressLine1: "address_line1",
  addressLine2: "address_line2",
  city: "city",
  state: "state",
  postalCode: "postal_code",
  country: "country",
  medicalHistory: "medical_history",
  allergies: "allergies",
};

const UPDATE_COLUMNS = { ...COLUMNS, status: "status" };

const findById = async (id) =>
  firstRow(await query("SELECT * FROM patients WHERE id = $1", [id]), RESOURCE);

const findAll = async ({ limit, offset }) => {
  const result = await query(
    "SELECT * FROM patients ORDER BY created_at DESC, id LIMIT $1 OFFSET $2",
    [limit, offset],
  );
  return result.rows;
};

const create = (data) =>
  insertRow({ table: "patients", columnMap: COLUMNS, data });

const update = (id, fields) =>
  updateById({
    table: "patients",
    id,
    columnMap: UPDATE_COLUMNS,
    fields,
    resource: RESOURCE,
  });

const remove = async (id) =>
  firstRow(
    await query("DELETE FROM patients WHERE id = $1 RETURNING *", [id]),
    RESOURCE,
  );

module.exports = {
  findById,
  findAll,
  create,
  update,
  remove,
};
