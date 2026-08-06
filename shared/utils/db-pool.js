const { Pool } = require("pg");
const logger = require("./logger");
const config = require("../constants/config");

class DatabasePool {
  constructor() {
    this.pool = null;
  }

  initialize(connectionConfig) {
    this.pool = new Pool({
      ...connectionConfig,
      max: config.DATABASE.CONNECTION_POOL_SIZE,
      idleTimeoutMillis: config.DATABASE.IDLE_TIMEOUT,
      statement_timeout: config.DATABASE.STATEMENT_TIMEOUT,
    });

    this.pool.on("error", (err) => {
      logger.error({ err }, "Unexpected error on idle client");
    });

    logger.info("Database pool initialized");
  }

  async query(text, values) {
    const start = Date.now();
    try {
      const result = await this.pool.query(text, values);
      const duration = Date.now() - start;
      if (duration > 1000) {
        logger.warn(
          { duration, query: text.substring(0, 50) },
          "Slow query detected",
        );
      }
      return result;
    } catch (err) {
      logger.error({ err, query: text }, "Query failed");
      throw err;
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
      logger.info("Database pool closed");
    }
  }
}

module.exports = new DatabasePool();
