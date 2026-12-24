const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const enums = require("@healthcare/shared/enums");
const { EMIT_RULES, buildFiles } = require("./generate-schema");

const files = buildFiles();
const byFile = Object.fromEntries(
  files.map(({ file, content }) => [file, content]),
);
const SERVICE_FILES = files
  .filter(({ content }) => content.includes("outbox_events"))
  .map(({ file }) => file);

test("committed schema files match the generator output", () => {
  files.forEach(({ dir, file, content }) => {
    const committed = fs.readFileSync(path.join(dir, file), "utf8");
    assert.strictEqual(
      committed,
      content,
      `${file} is out of date, run npm run db:generate`,
    );
  });
});

test("every database is created", () => {
  Object.values(enums.DatabaseName).forEach((database) => {
    assert.ok(
      byFile["00-create-databases.sql"].includes(
        `CREATE DATABASE ${database};`,
      ),
    );
  });
});

test("status checks contain every enum value", () => {
  const expectations = [
    ["10-patient-db.sql", enums.ServiceStatus],
    ["10-patient-db.sql", enums.Gender],
    ["11-appointment-db.sql", enums.AppointmentStatus],
    ["12-lab-db.sql", enums.LabOrderStatus],
    ["13-pharmacy-db.sql", enums.PrescriptionStatus],
    ["14-billing-db.sql", enums.BillingStatus],
    ["15-notification-db.sql", enums.NotificationType],
    ["16-saga-db.sql", enums.SagaStatus],
    ["17-dlq-db.sql", enums.DlqStatus],
  ];
  expectations.forEach(([file, enumObject]) => {
    Object.values(enumObject).forEach((value) => {
      assert.ok(
        byFile[file].includes(`'${value}'`),
        `${file} is missing ${value}`,
      );
    });
  });
});

test("no cross-database foreign keys and no ssn column", () => {
  files.forEach(({ file, content }) => {
    assert.ok(!content.includes("REFERENCES"), `${file} has a foreign key`);
    assert.ok(!/\bssn\b/i.test(content), `${file} has an ssn column`);
  });
});

test("every outbox exists and every service database has emit triggers", () => {
  assert.strictEqual(SERVICE_FILES.length, 7);
  SERVICE_FILES.filter((file) => file !== "16-saga-db.sql").forEach((file) => {
    assert.ok(
      byFile[file].includes("CREATE FUNCTION enqueue_event") ||
        byFile[file].includes("FUNCTION enqueue_event"),
    );
    assert.ok(
      /CREATE TRIGGER \w+_emit_events AFTER INSERT OR UPDATE/.test(
        byFile[file],
      ),
      `${file} has no emit trigger`,
    );
  });
});

test("emit rules only use known event types and cover every domain event", () => {
  const known = new Set(Object.values(enums.EventType));
  const emitted = new Set();
  Object.values(EMIT_RULES)
    .flat()
    .forEach((rule) => {
      assert.ok(
        known.has(rule.eventType),
        `${rule.eventType} is not an EventType`,
      );
      emitted.add(rule.eventType);
    });
  assert.deepStrictEqual([...known].sort(), [...emitted].sort());
});

test("only the appointment and lab databases hold billing holds", () => {
  const holders = files
    .filter(({ content }) => content.includes("CREATE TABLE billing_holds"))
    .map(({ file }) => file);
  assert.deepStrictEqual(holders.sort(), [
    "11-appointment-db.sql",
    "12-lab-db.sql",
  ]);
});

test("the outbox is enabled for exactly the six service databases", () => {
  const enable = byFile["99-enable-outbox.sql"];
  [
    enums.DatabaseName.PATIENT,
    enums.DatabaseName.APPOINTMENT,
    enums.DatabaseName.LAB,
    enums.DatabaseName.PHARMACY,
    enums.DatabaseName.BILLING,
    enums.DatabaseName.NOTIFICATION,
  ].forEach((database) => {
    assert.ok(
      enable.includes(
        `ALTER DATABASE ${database} SET app.outbox_enabled = 'on';`,
      ),
    );
  });
  assert.ok(
    !enable.includes(enums.DatabaseName.SAGA) &&
      !enable.includes(enums.DatabaseName.DLQ),
  );
});
