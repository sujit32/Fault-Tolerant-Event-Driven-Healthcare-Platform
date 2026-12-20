const { query } = require("../clients/pg-pool");
const { PAGINATION } = require("../constants/config");
const {
  ConflictError,
  NotFoundError,
  ValidationError,
} = require("../constants/errors");

const parsePagination = (
  { page, limit } = {},
  defaultLimit = PAGINATION.DEFAULT_LIMIT,
) => {
  const parsedPage =
    page === undefined ? PAGINATION.DEFAULT_PAGE : Number(page);
  const parsedLimit = limit === undefined ? defaultLimit : Number(limit);
  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw new ValidationError("page must be a positive integer", "page");
  }
  if (
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > PAGINATION.MAX_LIMIT
  ) {
    throw new ValidationError(
      `limit must be between 1 and ${PAGINATION.MAX_LIMIT}`,
      "limit",
    );
  }
  return {
    page: parsedPage,
    limit: parsedLimit,
    offset: (parsedPage - 1) * parsedLimit,
  };
};

const firstRow = (result, resource) => {
  if (result.rows.length === 0) {
    throw new NotFoundError(`${resource} not found`, resource);
  }
  return result.rows[0];
};

const collectFields = (columnMap, fields) => {
  const columns = [];
  const values = [];
  Object.entries(columnMap).forEach(([key, column]) => {
    if (fields[key] !== undefined) {
      columns.push(column);
      values.push(fields[key]);
    }
  });
  return { columns, values };
};

const insertRow = async ({ table, columnMap, data, executor = query }) => {
  const { columns, values } = collectFields(columnMap, data);
  const placeholders = values.map((_, index) => `$${index + 1}`);
  const result = await executor(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")}) RETURNING *`,
    values,
  );
  return result.rows[0];
};

const updateStatement = ({ table, columnMap, fields, id, sources }) => {
  const { columns, values } = collectFields(columnMap, fields);
  if (columns.length === 0) {
    throw new ValidationError("No updatable fields supplied");
  }
  const assignments = columns.map(
    (column, index) => `${column} = $${index + 1}`,
  );
  values.push(id);
  let where = `id = $${values.length}`;
  if (sources) {
    values.push(sources);
    where += ` AND status = ANY($${values.length})`;
  }
  return {
    text: `UPDATE ${table} SET ${assignments.join(", ")} WHERE ${where} RETURNING *`,
    values,
  };
};

const updateById = async ({ table, id, columnMap, fields, resource }) => {
  const { text, values } = updateStatement({ table, columnMap, fields, id });
  return firstRow(await query(text, values), resource);
};

const sourcesFor = (transitions, next) =>
  Object.entries(transitions)
    .filter(([from, targets]) => from === next || targets.includes(next))
    .map(([from]) => from);

const updateWithTransition = async ({
  table,
  id,
  columnMap,
  fields,
  transitions,
  resource,
}) => {
  const sources = sourcesFor(transitions, fields.status);
  const { text, values } = updateStatement({
    table,
    columnMap,
    fields,
    id,
    sources,
  });
  const result = await query(text, values);
  if (result.rows.length > 0) {
    return result.rows[0];
  }
  const current = await query(`SELECT status FROM ${table} WHERE id = $1`, [
    id,
  ]);
  if (current.rows.length === 0) {
    throw new NotFoundError(`${resource} not found`, resource);
  }
  throw new ConflictError(
    `${resource} cannot change status from ${current.rows[0].status} to ${fields.status}`,
    "status",
  );
};

module.exports = {
  parsePagination,
  firstRow,
  collectFields,
  insertRow,
  updateStatement,
  updateById,
  sourcesFor,
  updateWithTransition,
};
