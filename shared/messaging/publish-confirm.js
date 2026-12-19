const { once } = require("events");
const { AMQP_CONFIG } = require("../constants/config");
const { TimeoutError } = require("../constants/errors");

const publishWithConfirm = async (
  channel,
  exchange,
  routingKey,
  content,
  options = {},
) => {
  let timer;
  let flushed = true;
  const confirmed = new Promise((resolve, reject) => {
    timer = setTimeout(
      () =>
        reject(new TimeoutError("Publish confirmation timed out", "publish")),
      AMQP_CONFIG.CONFIRM_TIMEOUT_MS,
    );
    flushed = channel.publish(exchange, routingKey, content, options, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
  try {
    if (!flushed) {
      await Promise.race([once(channel, "drain"), confirmed]);
    }
    await confirmed;
  } finally {
    clearTimeout(timer);
  }
};

module.exports = {
  publishWithConfirm,
};
