const amqp = require("amqplib");
const logger = require("../utils/logger");
const { AMQP_CONFIG } = require("../constants/config");
const { ServiceUnavailableError } = require("../constants/errors");
const { sleep } = require("../utils/retry-utils");

const buildUrl = () => {
  const {
    RABBITMQ_HOST = "localhost",
    RABBITMQ_PORT = "5672",
    RABBITMQ_USER,
    RABBITMQ_PASSWORD,
  } = process.env;
  const credentials = `${encodeURIComponent(RABBITMQ_USER)}:${encodeURIComponent(RABBITMQ_PASSWORD)}`;
  return `amqp://${credentials}@${RABBITMQ_HOST}:${RABBITMQ_PORT}`;
};

class AmqpManager {
  constructor({ url } = {}) {
    this.url = url;
    this.connection = null;
    this.connecting = null;
    this.setups = [];
    this.closing = false;
  }

  start() {
    if (!this.connecting) {
      this.connecting = this.connectLoop();
    }
    return this.connecting;
  }

  async connectLoop() {
    let delay = AMQP_CONFIG.RECONNECT_MIN_MS;
    while (!this.closing) {
      let connection = null;
      try {
        connection = await amqp.connect(this.url || buildUrl(), {
          heartbeat: AMQP_CONFIG.HEARTBEAT_SECONDS,
        });
        connection.on("error", (err) =>
          logger.error({ err }, "AMQP connection error"),
        );
        connection.on("close", () => this.handleClose(connection));
        this.connection = connection;
        for (const setup of this.setups) {
          await setup(connection);
        }
        logger.info("AMQP connected");
        return connection;
      } catch (err) {
        this.connection = null;
        if (connection) {
          connection.removeAllListeners("close");
          await connection.close().catch(() => {});
        }
        logger.warn(
          { err: err.message, delayMs: delay },
          "AMQP connect failed, retrying",
        );
        await sleep(delay);
        delay = Math.min(delay * 2, AMQP_CONFIG.RECONNECT_MAX_MS);
      }
    }
    return null;
  }

  handleClose(connection) {
    if (this.connection !== connection) {
      return;
    }
    this.connection = null;
    if (!this.closing) {
      logger.warn("AMQP connection closed, reconnecting");
      this.connecting = this.connectLoop();
    }
  }

  async addSetup(setup) {
    this.setups.push(setup);
    if (this.connection) {
      await setup(this.connection);
    }
  }

  async ready(timeoutMs = AMQP_CONFIG.READY_TIMEOUT_MS) {
    if (this.connection) {
      return this.connection;
    }
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new ServiceUnavailableError(
              "Message broker unavailable",
              "rabbitmq",
            ),
          ),
        timeoutMs,
      );
    });
    try {
      return await Promise.race([this.start(), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  async close() {
    this.closing = true;
    if (this.connection) {
      const closing = this.connection;
      this.connection = null;
      await closing.close().catch(() => {});
    }
  }
}

module.exports = {
  AmqpManager,
  buildUrl,
};
