const pino = require("pino");

const transport = pino.transport({
  target: "pino-pretty",
  options: {
    colorize: true,
    singleLine: false,
    translateTime: "SYS:standard",
  },
});

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  transport,
});

module.exports = logger;
