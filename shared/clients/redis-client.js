const { createClient } = require("redis");
const logger = require("../utils/logger");

let connecting = null;

const getRedis = () => {
  if (!connecting) {
    const client = createClient({
      url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
    });
    client.on("error", (err) => logger.error({ err }, "Redis client error"));
    connecting = client.connect().then(() => client);
    connecting.catch(() => {
      connecting = null;
    });
  }
  return connecting;
};

const closeRedis = async () => {
  if (connecting) {
    const pending = connecting;
    connecting = null;
    const client = await pending;
    await client.quit();
  }
};

module.exports = {
  getRedis,
  closeRedis,
};
