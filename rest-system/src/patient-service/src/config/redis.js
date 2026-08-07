const redis = require("redis");
const logger = require("@healthcare/shared/logger");

const redisClient = redis.createClient({
  url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
});

redisClient
  .connect()
  .catch((err) => logger.error({ err }, "Redis connection failed"));

module.exports = redisClient;
