const { query } = require("../../clients/pg-pool");
const { DlqStatus } = require("../../constants/enums");
const { ConflictError, NotFoundError } = require("../../constants/errors");

const RESOURCE = "Dead letter message";

const store = async (record) => {
  const result = await query(
    `INSERT INTO dlq_messages
       (dedupe_key, message_id, source_queue, routing_key, event_type, payload_raw,
        payload_valid, payload, headers, retry_count, error_message)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11)
     ON CONFLICT (dedupe_key) DO UPDATE SET
       status = $12,
       failed_at = CURRENT_TIMESTAMP,
       headers = EXCLUDED.headers,
       retry_count = EXCLUDED.retry_count,
       error_message = EXCLUDED.error_message,
       failure_count = dlq_messages.failure_count + 1
     WHERE dlq_messages.status <> $12
     RETURNING id, (xmax = 0) AS inserted`,
    [
      record.dedupeKey,
      record.messageId,
      record.sourceQueue,
      record.routingKey,
      record.eventType,
      record.payloadRaw,
      record.payloadValid,
      record.payload,
      record.headers,
      record.retryCount,
      record.errorMessage,
      DlqStatus.PENDING,
    ],
  );
  if (result.rows.length === 0) {
    return "duplicate";
  }
  return result.rows[0].inserted ? "stored" : "reopened";
};

const list = async ({ status, queue, limit, offset }) => {
  const result = await query(
    `SELECT * FROM dlq_messages
     WHERE ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR source_queue = $2)
     ORDER BY failed_at DESC, id LIMIT $3 OFFSET $4`,
    [status ?? null, queue ?? null, limit, offset],
  );
  return result.rows;
};

const stats = async () => {
  const result = await query(
    "SELECT status, source_queue, count(*)::int AS count FROM dlq_messages GROUP BY status, source_queue ORDER BY status, source_queue",
  );
  return result.rows;
};

const pendingCount = async () => {
  const result = await query(
    "SELECT count(*)::int AS pending FROM dlq_messages WHERE status = $1",
    [DlqStatus.PENDING],
  );
  return result.rows[0].pending;
};

const findById = async (id, executor = query) => {
  const result = await executor("SELECT * FROM dlq_messages WHERE id = $1", [
    id,
  ]);
  if (result.rows.length === 0) {
    throw new NotFoundError(`${RESOURCE} not found`, RESOURCE);
  }
  return result.rows[0];
};

const lockById = async (id, executor) => {
  const result = await executor(
    "SELECT * FROM dlq_messages WHERE id = $1 FOR UPDATE",
    [id],
  );
  if (result.rows.length === 0) {
    throw new NotFoundError(`${RESOURCE} not found`, RESOURCE);
  }
  return result.rows[0];
};

const markReplayed = async (id, executor) => {
  const result = await executor(
    `UPDATE dlq_messages SET status = $2, replayed_at = CURRENT_TIMESTAMP, replay_count = replay_count + 1
     WHERE id = $1 AND status = $3 RETURNING *`,
    [id, DlqStatus.REPLAYED, DlqStatus.PENDING],
  );
  return result.rows[0];
};

const markDiscarded = async (id) => {
  const result = await query(
    "UPDATE dlq_messages SET status = $2 WHERE id = $1 AND status = $3 RETURNING *",
    [id, DlqStatus.DISCARDED, DlqStatus.PENDING],
  );
  if (result.rows.length > 0) {
    return result.rows[0];
  }
  const current = await findById(id);
  throw new ConflictError(
    `${RESOURCE} is ${current.status}, only PENDING messages can be discarded`,
    "status",
  );
};

const pendingIds = async ({ queue, limit }) => {
  const result = await query(
    `SELECT id FROM dlq_messages WHERE status = $1 AND ($2::text IS NULL OR source_queue = $2)
     ORDER BY failed_at, id LIMIT $3`,
    [DlqStatus.PENDING, queue ?? null, limit],
  );
  return result.rows.map((row) => row.id);
};

module.exports = {
  store,
  list,
  stats,
  pendingCount,
  findById,
  lockById,
  markReplayed,
  markDiscarded,
  pendingIds,
};
