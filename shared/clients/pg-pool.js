const { Pool } = require("pg");
const logger = require("../utils/logger");
const { DATABASE } = require("../constants/config");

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

const query = (text, values) => getPool().query(text, values);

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
  closePool,
};
