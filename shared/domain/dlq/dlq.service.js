const repository = require("./dlq.repository");
const { withTransaction } = require("../../clients/pg-pool");
const { DlqStatus, MessageHeader } = require("../../constants/enums");
const { ConflictError, ValidationError } = require("../../constants/errors");
const { PAGINATION } = require("../../constants/config");
const { EVENTS_QUEUE_SUFFIX } = require("../../messaging/dlq-message");
const {
  dlqMessagesReplayedTotal,
} = require("../../messaging/messaging-metrics");
const { parsePagination } = require("../db-helpers");
const { validateEnum, validateUUID } = require("../../utils/validation");

const serviceFromQueue = (queue) => {
  if (!queue || !queue.endsWith(EVENTS_QUEUE_SUFFIX)) {
    throw new ConflictError(
      `Cannot replay: unknown source queue ${queue}`,
      "source_queue",
    );
  }
  return queue.slice(0, -EVENTS_QUEUE_SUFFIX.length);
};

const resolveContent = (row, override) => {
  if (override !== undefined) {
    if (typeof override !== "object" || override === null) {
      throw new ValidationError("payload must be a JSON object", "payload");
    }
    return Buffer.from(JSON.stringify(override));
  }
  if (!row.payload_valid) {
    throw new ConflictError(
      "The stored payload is not valid JSON. Send a corrected payload in the request body, or discard the message",
      "payload",
    );
  }
  return Buffer.from(row.payload_raw);
};

const createDlqService = ({ publishReplay }) => {
  const replay = async (id, override) => {
    validateUUID(id);
    return withTransaction(async (client) => {
      const executor = (text, values) => client.query(text, values);
      const row = await repository.lockById(id, executor);
      if (row.status !== DlqStatus.PENDING) {
        throw new ConflictError(
          `Dead letter message is ${row.status}, only PENDING messages can be replayed`,
          "status",
        );
      }
      const content = resolveContent(row, override);
      await publishReplay({
        service: serviceFromQueue(row.source_queue),
        content,
        messageId: row.message_id || row.dedupe_key,
        headers: { [MessageHeader.REPLAYED_FROM]: row.id },
      });
      const updated = await repository.markReplayed(id, executor);
      dlqMessagesReplayedTotal.inc({ source_queue: row.source_queue });
      return updated;
    });
  };

  return {
    async list(filters = {}) {
      const { status, queue } = filters;
      if (status !== undefined) {
        validateEnum(status, DlqStatus, "status");
      }
      const pagination = parsePagination(filters);
      const data = await repository.list({ status, queue, ...pagination });
      return { data, page: pagination.page, limit: pagination.limit };
    },

    async stats() {
      const rows = await repository.stats();
      const byStatus = {};
      rows.forEach((row) => {
        byStatus[row.status] = (byStatus[row.status] || 0) + row.count;
      });
      return { byStatus, byQueue: rows };
    },

    async get(id) {
      validateUUID(id);
      return repository.findById(id);
    },

    replay: (id, body = {}) => replay(id, body.payload),

    async replayAll({ queue, limit = PAGINATION.MAX_LIMIT } = {}) {
      const ids = await repository.pendingIds({
        queue,
        limit: Math.min(Number(limit), PAGINATION.MAX_LIMIT),
      });
      const failed = [];
      let replayed = 0;
      for (const id of ids) {
        try {
          await replay(id);
          replayed += 1;
        } catch (err) {
          failed.push({ id, error: err.message });
        }
      }
      return { matched: ids.length, replayed, failed };
    },

    async discard(id) {
      validateUUID(id);
      return repository.markDiscarded(id);
    },
  };
};

module.exports = {
  createDlqService,
  serviceFromQueue,
};
