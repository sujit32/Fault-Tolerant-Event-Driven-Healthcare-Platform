const amqp = require("amqplib");
const {
  createEvent,
  serializeMessage,
} = require("../../../shared/utils/message-utils");
const { ExchangeName } = require("../../../shared/messaging/topology");
const { EventType } = require("../../../shared/constants/enums");
const { sleep } = require("./client");

const INVALID_BODY = "not-json{";
const TICK_MS = 100;

const validMessage = (patientId) => {
  const event = createEvent({
    eventType: EventType.LAB_RESULT_READY,
    payload: { patient_id: patientId, test_name: "Full blood count" },
    patientId,
  });
  return { content: serializeMessage(event), messageId: event.eventId };
};

const connectPublisher = async (settings) => {
  const connection = await amqp.connect({
    hostname: "localhost",
    username: settings.RABBITMQ_USER,
    password: settings.RABBITMQ_PASSWORD,
  });
  const channel = await connection.createConfirmChannel();

  const send = ({ content, messageId }) =>
    channel.publish(ExchangeName.EVENTS, EventType.LAB_RESULT_READY, content, {
      persistent: true,
      contentType: "application/json",
      messageId,
    });

  return {
    async publishMix(count, ratio, patientId) {
      const invalid = Math.round(count * ratio);
      let remaining = invalid;
      for (let index = 0; index < count; index += 1) {
        const poison = Math.random() < remaining / (count - index);
        remaining -= poison ? 1 : 0;
        send(
          poison
            ? { content: Buffer.from(INVALID_BODY), messageId: `bad-${index}` }
            : validMessage(patientId),
        );
      }
      await channel.waitForConfirms();
      return { invalid, valid: count - invalid };
    },
    async publishAtRate(rate, seconds, patientId) {
      const startedAt = Date.now();
      const target = rate * seconds;
      let sent = 0;
      while (sent < target && Date.now() - startedAt < seconds * 2000) {
        const due = Math.min(
          target,
          Math.floor((rate * (Date.now() - startedAt)) / 1000),
        );
        while (sent < due) {
          send(validMessage(patientId));
          sent += 1;
        }
        await channel.waitForConfirms();
        await sleep(TICK_MS);
      }
      return { sent, seconds: (Date.now() - startedAt) / 1000 };
    },
    close: () => connection.close(),
  };
};

module.exports = {
  INVALID_BODY,
  connectPublisher,
};
