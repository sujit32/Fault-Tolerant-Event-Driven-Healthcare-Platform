const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  billingStatus,
  cleanName,
  convert,
  copyBlock,
  deterministicUuid,
  dosageFrom,
  escapeCopy,
  parseCsvLine,
  stateCode,
  stripSuffix,
} = require("./convert-synthea");

test("parses quoted CSV fields", () => {
  assert.deepStrictEqual(parseCsvLine('a,"b,c","d ""e"""'), [
    "a",
    "b,c",
    'd "e"',
  ]);
  assert.deepStrictEqual(parseCsvLine("a,,c"), ["a", "", "c"]);
});

test("escapes COPY text values", () => {
  assert.strictEqual(escapeCopy(null), "\\N");
  assert.strictEqual(escapeCopy("a\tb\nc\\d"), "a\\tb\\nc\\\\d");
  assert.strictEqual(copyBlock("t", ["a"], []), "");
});

test("deterministic uuids are stable and valid", () => {
  const first = deterministicUuid("x");
  assert.strictEqual(first, deterministicUuid("x"));
  assert.notStrictEqual(first, deterministicUuid("y"));
  assert.match(
    first,
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

test("cleans names and descriptions", () => {
  assert.strictEqual(cleanName("Corie618 Sofia418"), "Corie Sofia");
  assert.strictEqual(
    stripSuffix("Hyperlipidemia (disorder)"),
    "Hyperlipidemia",
  );
  assert.strictEqual(stateCode("Massachusetts"), "MA");
  assert.strictEqual(dosageFrom("Simvastatin 10 MG Oral Tablet"), "10 MG");
  assert.strictEqual(dosageFrom("Cetirizine"), "Standard");
});

test("maps claim coverage to a billing status", () => {
  assert.strictEqual(billingStatus(100, 90), "PAID");
  assert.strictEqual(billingStatus(100, 20), "APPROVED");
  assert.strictEqual(billingStatus(100, 0), "PENDING");
});

const writeCsv = (dir, name, header, rows) =>
  fs.writeFileSync(
    path.join(dir, `${name}.csv`),
    [header, ...rows].join("\n") + "\n",
  );

test("converts a small Synthea export into per-service seed files", async () => {
  const input = fs.mkdtempSync(path.join(os.tmpdir(), "synthea-"));
  const output = fs.mkdtempSync(path.join(os.tmpdir(), "seed-"));
  const pid = "11111111-1111-1111-1111-111111111111";
  const dead = "22222222-2222-2222-2222-222222222222";
  const enc = "33333333-3333-3333-3333-333333333333";

  writeCsv(
    input,
    "patients",
    "Id,BIRTHDATE,DEATHDATE,SSN,FIRST,LAST,GENDER,ADDRESS,CITY,STATE,ZIP",
    [
      `${pid},1980-01-02,,999-00-0000,Ann,Lee,F,1 Main St,Boston,Massachusetts,02100`,
      `${dead},1930-01-02,2020-01-01,999-00-0001,Old,Man,M,2 Main St,Boston,Massachusetts,02100`,
    ],
  );
  writeCsv(input, "providers", "Id,NAME", ["p1,Gabriel934 Reilly981"]);
  writeCsv(input, "organizations", "Id,NAME", ["o1,General Hospital"]);
  writeCsv(
    input,
    "encounters",
    "Id,START,STOP,PATIENT,ORGANIZATION,PROVIDER,ENCOUNTERCLASS,DESCRIPTION,TOTAL_CLAIM_COST,PAYER_COVERAGE,REASONDESCRIPTION",
    [
      `${enc},2026-01-05T10:00:00Z,2026-01-05T10:45:00Z,${pid},o1,p1,wellness,General examination (procedure),200.00,180.00,`,
    ],
  );
  writeCsv(
    input,
    "medications",
    "START,STOP,PATIENT,ENCOUNTER,CODE,DESCRIPTION,DISPENSES,REASONDESCRIPTION",
    [
      `2026-01-05T10:00:00Z,,${pid},${enc},314231,Simvastatin 10 MG Oral Tablet,3,Hyperlipidemia (disorder)`,
    ],
  );
  writeCsv(
    input,
    "observations",
    "DATE,PATIENT,ENCOUNTER,CATEGORY,CODE,DESCRIPTION,VALUE,UNITS",
    [
      `2026-01-05T10:00:00Z,${pid},${enc},laboratory,2339-0,Glucose,92.1,mg/dL`,
      `2026-01-05T10:00:00Z,${pid},${enc},vital-signs,8302-2,Body Height,164,cm`,
    ],
  );
  writeCsv(
    input,
    "conditions",
    "START,STOP,PATIENT,ENCOUNTER,CODE,DESCRIPTION",
    [
      `2020-01-01,,${pid},${enc},1,Hypertension (disorder)`,
      `2020-01-01,,${pid},${enc},3,Has a criminal record (finding)`,
    ],
  );
  writeCsv(
    input,
    "allergies",
    "START,STOP,PATIENT,ENCOUNTER,CODE,DESCRIPTION",
    [`2020-01-01,,${pid},${enc},2,Allergy to peanuts`],
  );

  const summary = await convert({ input, output });
  assert.deepStrictEqual(summary, {
    patients: 1,
    appointments: 1,
    labOrders: 1,
    prescriptions: 1,
    billing: 1,
  });

  const read = (name) => fs.readFileSync(path.join(output, name), "utf8");
  assert.ok(read("20-patient-db.sql").includes("\\connect patient_db"));
  assert.ok(
    read("20-patient-db.sql").includes(
      "Ann\tLee\tann.lee.1@example.test\t+15550000001",
    ),
  );
  assert.ok(
    read("20-patient-db.sql").includes("Hypertension\tAllergy to peanuts"),
  );
  assert.ok(!read("20-patient-db.sql").includes("criminal"));
  assert.ok(!read("20-patient-db.sql").includes("999-00-0000"));
  assert.ok(!read("20-patient-db.sql").includes("Old"));
  assert.ok(
    read("21-appointment-db.sql").includes(
      "Dr. Gabriel Reilly\tGeneral examination",
    ),
  );
  assert.ok(read("22-lab-db.sql").includes("Glucose"));
  assert.ok(!read("22-lab-db.sql").includes("Body Height"));
  assert.ok(read("23-pharmacy-db.sql").includes("10 MG"));
  assert.ok(read("24-billing-db.sql").includes("200.00\tPAID"));
  assert.ok(read("25-notification-db.sql").includes("COPY patient_replicas"));
});
