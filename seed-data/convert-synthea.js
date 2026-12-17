const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline");
const {
  AppointmentStatus,
  BillingStatus,
  DatabaseName,
  Gender,
  LabOrderStatus,
  PaymentMethod,
  PrescriptionStatus,
  ServiceStatus,
} = require("@healthcare/shared/enums");

const DEFAULTS = {
  input: path.join(__dirname, ".synthea-output", "csv"),
  output: path.join(__dirname, "..", "docker", "postgres", "seed"),
  patients: Infinity,
  maxEncounters: 5,
  maxLabs: 3,
  maxPrescriptions: 3,
};

const UUID_NAMESPACE = "6f1c2d9e-8a47-4b53-9c1e-5d2b7a3f4e60";
const COUNTRY = "USA";
const DEFAULT_FREQUENCY = "As directed";
const DEFAULT_DOSAGE = "Standard";
const DAYS_SUPPLY = 30;
const MAX_REFILLS = 11;
const DEFAULT_DURATION_MINUTES = 30;
const MIN_DURATION_MINUTES = 10;
const MAX_DURATION_MINUTES = 240;
const HISTORY_ITEMS = 5;
const PAID_COVERAGE_RATIO = 0.8;
const NO_VALUE = "None";
const DISORDER_PATTERN = /\(disorder\)\s*$/i;

const STATE_CODES = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

const parseCsvLine = (line) => {
  const fields = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      fields.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields;
};

const readCsv = async (file, onRow) => {
  if (!fs.existsSync(file)) {
    throw new Error(`Missing Synthea file: ${file}`);
  }
  const lines = readline.createInterface({
    input: fs.createReadStream(file, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  let header = null;
  for await (const line of lines) {
    if (line === "") {
      continue;
    }
    const fields = parseCsvLine(line);
    if (!header) {
      header = fields.map((name) => name.replace(/^\uFEFF/, ""));
    } else {
      const row = {};
      header.forEach((name, index) => {
        row[name] = fields[index] ?? "";
      });
      onRow(row);
    }
  }
};

const deterministicUuid = (name) => {
  const namespace = Buffer.from(UUID_NAMESPACE.replace(/-/g, ""), "hex");
  const hash = crypto
    .createHash("sha1")
    .update(Buffer.concat([namespace, Buffer.from(name)]))
    .digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const cleanName = (value) =>
  value.replace(/\d+/g, "").replace(/\s+/g, " ").trim();
const stripSuffix = (value) => value.replace(/\s*\([^()]*\)\s*$/, "").trim();
const truncate = (value, max) =>
  value.length > max ? value.slice(0, max) : value;
const toTimestamp = (iso) =>
  iso.replace("T", " ").replace("Z", "").slice(0, 19);
const toDate = (iso) => iso.slice(0, 10);
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const stateCode = (state) =>
  STATE_CODES[state] || (state ? state.slice(0, 2).toUpperCase() : null);

const genderCode = (value) => {
  if (value === Gender.MALE || value === Gender.FEMALE) {
    return value;
  }
  return Gender.UNKNOWN;
};

const durationMinutes = (start, stop) => {
  const minutes = Math.round((Date.parse(stop) - Date.parse(start)) / 60000);
  if (!Number.isFinite(minutes)) {
    return DEFAULT_DURATION_MINUTES;
  }
  return Math.min(
    MAX_DURATION_MINUTES,
    Math.max(MIN_DURATION_MINUTES, minutes),
  );
};

const dosageFrom = (description) => {
  const match = description.match(
    /\d+(?:\.\d+)?\s?(?:MG|MCG|G|ML|UNT|MEQ|%)(?:\/\d*\s?[A-Z]+)?/i,
  );
  return match ? match[0] : DEFAULT_DOSAGE;
};

const billingStatus = (total, coverage) => {
  if (coverage > 0 && coverage >= total * PAID_COVERAGE_RATIO) {
    return BillingStatus.PAID;
  }
  return coverage > 0 ? BillingStatus.APPROVED : BillingStatus.PENDING;
};

const keepLatest = (store, key, item, limit) => {
  const list = store.get(key) || [];
  list.push(item);
  list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  if (list.length > limit) {
    list.length = limit;
  }
  store.set(key, list);
};

const addDistinct = (store, key, value, limit) => {
  const list = store.get(key) || [];
  if (value && list.length < limit && !list.includes(value)) {
    list.push(value);
  }
  store.set(key, list);
};

const escapeCopy = (value) => {
  if (value === null || value === undefined) {
    return "\\N";
  }
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\t/g, "\\t")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r");
};

const copyBlock = (table, columns, rows) => {
  if (rows.length === 0) {
    return "";
  }
  const body = rows.map((row) => row.map(escapeCopy).join("\t")).join("\n");
  return `COPY ${table} (${columns.join(", ")}) FROM stdin;\n${body}\n\\.\n`;
};

const seedFile = (database, blocks) =>
  [
    "-- Generated by seed-data/convert-synthea.js. Do not edit.",
    `\\connect ${database}`,
    "",
    ...blocks.filter(Boolean),
  ].join("\n");

const REPLICA_COLUMNS = [
  "id",
  "first_name",
  "last_name",
  "email",
  "phone_number",
  "status",
];

const convert = async (overrides = {}) => {
  const options = { ...DEFAULTS, ...overrides };
  const file = (name) => path.join(options.input, `${name}.csv`);

  const patients = [];
  const patientIds = new Set();
  await readCsv(file("patients"), (row) => {
    if (row.DEATHDATE === "" && patients.length < options.patients) {
      patients.push(row);
      patientIds.add(row.Id);
    }
  });

  const providers = new Map();
  await readCsv(file("providers"), (row) =>
    providers.set(row.Id, cleanName(row.NAME)),
  );
  const organizations = new Map();
  await readCsv(file("organizations"), (row) =>
    organizations.set(row.Id, row.NAME),
  );

  const encounterProvider = new Map();
  const latestEncounters = new Map();
  await readCsv(file("encounters"), (row) => {
    if (!patientIds.has(row.PATIENT)) {
      return;
    }
    encounterProvider.set(row.Id, row.PROVIDER);
    keepLatest(
      latestEncounters,
      row.PATIENT,
      { ...row, date: row.START },
      options.maxEncounters,
    );
  });
  const keptEncounters = new Set();
  latestEncounters.forEach((list) =>
    list.forEach((row) => keptEncounters.add(row.Id)),
  );

  const latestMedications = new Map();
  await readCsv(file("medications"), (row) => {
    if (patientIds.has(row.PATIENT)) {
      keepLatest(
        latestMedications,
        row.PATIENT,
        { ...row, date: row.START },
        options.maxPrescriptions,
      );
    }
  });

  const latestLabs = new Map();
  await readCsv(file("observations"), (row) => {
    if (patientIds.has(row.PATIENT) && row.CATEGORY === "laboratory") {
      keepLatest(
        latestLabs,
        row.PATIENT,
        { ...row, date: row.DATE },
        options.maxLabs,
      );
    }
  });

  const conditions = new Map();
  await readCsv(file("conditions"), (row) => {
    if (
      patientIds.has(row.PATIENT) &&
      row.STOP === "" &&
      DISORDER_PATTERN.test(row.DESCRIPTION)
    ) {
      addDistinct(
        conditions,
        row.PATIENT,
        stripSuffix(row.DESCRIPTION),
        HISTORY_ITEMS,
      );
    }
  });

  const allergies = new Map();
  await readCsv(file("allergies"), (row) => {
    if (patientIds.has(row.PATIENT)) {
      addDistinct(
        allergies,
        row.PATIENT,
        stripSuffix(row.DESCRIPTION),
        HISTORY_ITEMS,
      );
    }
  });

  const patientRows = [];
  const replicaRows = [];
  patients.forEach((row, index) => {
    const firstName = cleanName(row.FIRST);
    const lastName = cleanName(row.LAST);
    const email = `${slug(firstName)}.${slug(lastName)}.${index + 1}@example.test`;
    const phone = `+1555${String(index + 1).padStart(7, "0")}`;
    patientRows.push([
      row.Id,
      firstName,
      lastName,
      email,
      phone,
      row.BIRTHDATE,
      genderCode(row.GENDER),
      truncate(row.ADDRESS, 255),
      truncate(row.CITY, 100),
      stateCode(row.STATE),
      truncate(row.ZIP, 10),
      COUNTRY,
      (conditions.get(row.Id) || []).join("; ") || NO_VALUE,
      (allergies.get(row.Id) || []).join(", ") || NO_VALUE,
      ServiceStatus.ACTIVE,
    ]);
    replicaRows.push([
      row.Id,
      firstName,
      lastName,
      email,
      phone,
      ServiceStatus.ACTIVE,
    ]);
  });

  const appointmentRows = [];
  const billingRows = [];
  patients.forEach((patient) => {
    (latestEncounters.get(patient.Id) || []).forEach((row) => {
      const providerName = `Dr. ${providers.get(row.PROVIDER) || "Unknown"}`;
      const description = truncate(
        stripSuffix(row.DESCRIPTION) || row.ENCOUNTERCLASS,
        100,
      );
      appointmentRows.push([
        row.Id,
        patient.Id,
        truncate(providerName, 255),
        description,
        toTimestamp(row.START),
        durationMinutes(row.START, row.STOP),
        truncate(organizations.get(row.ORGANIZATION) || "", 255) || null,
        stripSuffix(row.REASONDESCRIPTION) || null,
        AppointmentStatus.COMPLETED,
      ]);

      const total = Number.parseFloat(row.TOTAL_CLAIM_COST) || 0;
      const coverage = Number.parseFloat(row.PAYER_COVERAGE) || 0;
      const status = billingStatus(total, coverage);
      billingRows.push([
        deterministicUuid(`billing|${row.Id}`),
        patient.Id,
        toDate(row.START),
        description,
        truncate(providerName, 255),
        total.toFixed(2),
        status,
        status === BillingStatus.PAID ? toDate(row.START) : null,
        coverage > 0 ? PaymentMethod.INSURANCE : PaymentMethod.SELF_PAY,
      ]);
    });
  });

  const labRows = [];
  patients.forEach((patient) => {
    (latestLabs.get(patient.Id) || []).forEach((row) => {
      const results = `${row.VALUE} ${row.UNITS}`.trim();
      labRows.push([
        deterministicUuid(
          `lab|${patient.Id}|${row.ENCOUNTER}|${row.CODE}|${row.DATE}`,
        ),
        patient.Id,
        keptEncounters.has(row.ENCOUNTER) ? row.ENCOUNTER : null,
        truncate(row.DESCRIPTION, 255),
        `LOINC ${row.CODE}`,
        LabOrderStatus.COMPLETED,
        results || null,
        toTimestamp(row.DATE),
        toTimestamp(row.DATE),
      ]);
    });
  });

  const prescriptionRows = [];
  patients.forEach((patient) => {
    (latestMedications.get(patient.Id) || []).forEach((row) => {
      const dispenses = Number.parseInt(row.DISPENSES, 10) || 1;
      const prescriber = providers.get(encounterProvider.get(row.ENCOUNTER));
      prescriptionRows.push([
        deterministicUuid(
          `rx|${patient.Id}|${row.ENCOUNTER}|${row.CODE}|${row.START}`,
        ),
        patient.Id,
        keptEncounters.has(row.ENCOUNTER) ? row.ENCOUNTER : null,
        truncate(row.DESCRIPTION, 255),
        truncate(dosageFrom(row.DESCRIPTION), 100),
        DEFAULT_FREQUENCY,
        Math.max(1, dispenses),
        DAYS_SUPPLY,
        Math.min(MAX_REFILLS, Math.max(0, dispenses - 1)),
        toDate(row.START),
        row.STOP ? toDate(row.STOP) : null,
        row.STOP ? PrescriptionStatus.FULFILLED : PrescriptionStatus.ACTIVE,
        prescriber ? truncate(`Dr. ${prescriber}`, 255) : null,
        stripSuffix(row.REASONDESCRIPTION) || null,
      ]);
    });
  });

  const files = {
    "20-patient-db.sql": seedFile(DatabaseName.PATIENT, [
      copyBlock(
        "patients",
        [
          "id",
          "first_name",
          "last_name",
          "email",
          "phone_number",
          "date_of_birth",
          "gender",
          "address_line1",
          "city",
          "state",
          "postal_code",
          "country",
          "medical_history",
          "allergies",
          "status",
        ],
        patientRows,
      ),
    ]),
    "21-appointment-db.sql": seedFile(DatabaseName.APPOINTMENT, [
      copyBlock("patient_replicas", REPLICA_COLUMNS, replicaRows),
      copyBlock(
        "appointments",
        [
          "id",
          "patient_id",
          "provider_name",
          "appointment_type",
          "appointment_date",
          "duration_minutes",
          "location",
          "notes",
          "status",
        ],
        appointmentRows,
      ),
    ]),
    "22-lab-db.sql": seedFile(DatabaseName.LAB, [
      copyBlock("patient_replicas", REPLICA_COLUMNS, replicaRows),
      copyBlock(
        "lab_orders",
        [
          "id",
          "patient_id",
          "appointment_id",
          "test_name",
          "test_description",
          "status",
          "results",
          "ordered_date",
          "expected_completion_date",
        ],
        labRows,
      ),
    ]),
    "23-pharmacy-db.sql": seedFile(DatabaseName.PHARMACY, [
      copyBlock("patient_replicas", REPLICA_COLUMNS, replicaRows),
      copyBlock(
        "prescriptions",
        [
          "id",
          "patient_id",
          "appointment_id",
          "medication_name",
          "dosage",
          "frequency",
          "quantity",
          "days_supply",
          "refills_authorized",
          "start_date",
          "end_date",
          "status",
          "prescriber_name",
          "pharmacy_instructions",
        ],
        prescriptionRows,
      ),
    ]),
    "24-billing-db.sql": seedFile(DatabaseName.BILLING, [
      copyBlock("patient_replicas", REPLICA_COLUMNS, replicaRows),
      copyBlock(
        "billing",
        [
          "id",
          "patient_id",
          "service_date",
          "service_description",
          "provider_name",
          "amount_charged",
          "status",
          "payment_date",
          "payment_method",
        ],
        billingRows,
      ),
    ]),
    "25-notification-db.sql": seedFile(DatabaseName.NOTIFICATION, [
      copyBlock("patient_replicas", REPLICA_COLUMNS, replicaRows),
    ]),
  };

  fs.mkdirSync(options.output, { recursive: true });
  Object.entries(files).forEach(([name, content]) => {
    fs.writeFileSync(path.join(options.output, name), content);
  });

  return {
    patients: patientRows.length,
    appointments: appointmentRows.length,
    labOrders: labRows.length,
    prescriptions: prescriptionRows.length,
    billing: billingRows.length,
  };
};

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]
      .replace(/^--/, "")
      .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    args[key] = argv[i + 1];
  }
  return args;
};

const numericOptions = [
  "patients",
  "maxEncounters",
  "maxLabs",
  "maxPrescriptions",
];

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  numericOptions.forEach((key) => {
    if (args[key] !== undefined) {
      args[key] = Number(args[key]);
    }
  });
  if (args.input) {
    args.input = path.resolve(args.input);
  }
  if (args.output) {
    args.output = path.resolve(args.output);
  }
  const summary = await convert(args);
  console.log("Seed written:", summary);
};

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = {
  convert,
  parseCsvLine,
  escapeCopy,
  copyBlock,
  deterministicUuid,
  cleanName,
  stripSuffix,
  stateCode,
  dosageFrom,
  billingStatus,
};
