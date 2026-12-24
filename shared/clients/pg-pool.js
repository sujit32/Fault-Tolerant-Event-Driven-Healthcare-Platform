const { Pool } = require("pg");
const logger = require("../utils/logger");
const { DATABASE } = require("../constants/config");
const { getContext } = require("../utils/request-context");

let pool = null;

const getPool = () => {
  if (!pool) {
    pool = new Pool({
      host: process.env.POSTGRES_HOST,
      port: Number(process.env.POSTGRES_PORT),
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,
      max: DATABASE.CONNECTION_POOL_SIZE,
      idleTimeoutMillis: DATABASE.IDLE_TIMEOUT,
      statement_timeout: DATABASE.STATEMENT_TIMEOUT,
      connectionTimeoutMillis: DATABASE.CONNECTION_TIMEOUT,
    });
    pool.on("error", (err) =>
      logger.error({ err }, "Idle database client error"),
    );
  }
  return pool;
};

const WRITE_STATEMENT = /^\s*(INSERT|UPDATE|DELETE)\b/i;
const SET_TRACE_CONTEXT = `SELECT set_config('app.correlation_id', $1, true),
  set_config('app.workflow_id', $2, true), set_config('app.saga_id', $3, true)`;

const applyTraceContext = async (client) => {
  const { correlationId, workflowId, sagaId } = getContext();
  if (correlationId || sagaId) {
    await client.query(SET_TRACE_CONTEXT, [
      correlationId || "",
      workflowId || correlationId || "",
      sagaId || "",
    ]);
  }
};

const withTransaction = async (work) => {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await applyTraceContext(client);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

const query = (text, values) => {
  const { client, correlationId } = getContext();
  if (client) {
    return client.query(text, values);
  }
  return correlationId && WRITE_STATEMENT.test(text)
    ? withTransaction((transaction) => transaction.query(text, values))
    : getPool().query(text, values);
};

const closePool = async () => {
  if (pool) {
    const closing = pool;
    pool = null;
    await closing.end();
  }
};

module.exports = {
  getPool,
  query,
  withTransaction,
  closePool,
};
