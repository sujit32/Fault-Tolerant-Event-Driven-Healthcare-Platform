const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const enums = require("@healthcare/shared/enums");
const { OUTPUT_DIR, buildFiles } = require("./generate-schema");

const files = buildFiles();
const byFile = Object.fromEntries(
  files.map(({ file, content }) => [file, content]),
);

test("committed schema files match the generator output", () => {
  files.forEach(({ file, content }) => {
    const committed = fs.readFileSync(path.join(OUTPUT_DIR, file), "utf8");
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
