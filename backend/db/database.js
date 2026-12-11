/**
 * SQLite Database Layer for Nalam Connect Backend
 *
 * Uses sql.js and a local SQLite file stored in backend/db/data.sqlite.
 */
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const initSqlJs = require("sql.js");
const { OFFICIAL_PORTAL_SOURCES } = require("../config/portal-sources");

const DB_FILE = path.join(__dirname, "data.sqlite");
let SQL = null;
let db = null;

async function initDb() {
  if (db) return db;

  SQL = await initSqlJs();

  const fileExists = fs.existsSync(DB_FILE);
  const data = fileExists ? fs.readFileSync(DB_FILE) : null;
  db = new SQL.Database(data ? new Uint8Array(data) : undefined);

  initSchema();
  return db;
}

function getDb() {
  if (!db) throw new Error("Database not initialized. Call initDb() first.");
  return db;
}

function persistDb() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function all(sql, params = []) {
  const stmt = getDb().prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];

  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }

  stmt.free();
  return rows;
}

function get(sql, params = []) {
  const stmt = getDb().prepare(sql);
  if (params.length) stmt.bind(params);
  const row = stmt.step() ? stmt.getAsObject() : null;
  stmt.free();
  return row;
}

function run(sql, params = []) {
  const database = getDb();
  if (params.length) {
    database.run(sql, params);
  } else {
    database.run(sql);
  }
  persistDb();
}

function runNoSave(sql, params = []) {
  const database = getDb();
  if (params.length) {
    database.run(sql, params);
  } else {
    database.run(sql);
  }
}

function normalizeJsonField(value) {
  if (value === undefined || value === null) return "{}";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function normalizeArrayField(value) {
  if (value === undefined || value === null) return "[]";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return JSON.stringify(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function initSchema() {
  const createStatements = [
    `CREATE TABLE IF NOT EXISTS schemes (
      scheme_id TEXT PRIMARY KEY,
      name TEXT,
      name_hindi TEXT,
      ministry TEXT,
      department TEXT,
      category TEXT,
      sector TEXT,
      description TEXT,
      description_simple TEXT,
      eligibility_text TEXT,
      eligibility_structured TEXT,
      benefits_text TEXT,
      benefits_amount TEXT,
      required_documents TEXT,
      application_process TEXT,
      official_url TEXT,
      application_url TEXT,
      helpline TEXT,
      source_portal TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT,
      last_synced_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS scheme_versions (
      version_id TEXT PRIMARY KEY,
      scheme_id TEXT,
      field_changed TEXT,
      old_value TEXT,
      new_value TEXT,
      changed_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS sync_logs (
      log_id TEXT PRIMARY KEY,
      source TEXT,
      sync_type TEXT,
      status TEXT,
      schemes_found INTEGER,
      schemes_added INTEGER,
      schemes_updated INTEGER,
      schemes_archived INTEGER,
      errors TEXT,
      started_at TEXT,
      completed_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS data_sources (
      source_id TEXT PRIMARY KEY,
      name TEXT,
      url TEXT,
      type TEXT,
      is_enabled INTEGER,
      status TEXT,
      schemes_count INTEGER,
      error_message TEXT,
      last_checked_at TEXT,
      last_success_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS notifications (
      notif_id TEXT PRIMARY KEY,
      scheme_id TEXT,
      type TEXT,
      title TEXT,
      message TEXT,
      is_read INTEGER,
      created_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS applications (
      application_id TEXT PRIMARY KEY,
      user_id TEXT,
      scheme_name TEXT,
      application_number TEXT,
      submission_date TEXT,
      status TEXT,
      remarks TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS application_files (
      file_id TEXT PRIMARY KEY,
      application_id TEXT,
      file_name TEXT,
      file_path TEXT,
      upload_date TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS government_applications (
      application_number TEXT PRIMARY KEY,
      scheme_name TEXT,
      status TEXT,
      remarks TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      name TEXT,
      dob TEXT,
      gender TEXT,
      address TEXT,
      pan_number TEXT,
      annual_income TEXT,
      category TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS user_documents (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      document_type TEXT,
      file_path TEXT,
      extracted_data TEXT,
      upload_date TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS user_document_checklist (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      scheme_id TEXT NOT NULL,
      document_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, scheme_id, document_name)
    );`,
    `CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      country_code TEXT NOT NULL DEFAULT '+91',
      mobile TEXT NOT NULL,
      phone_e164 TEXT UNIQUE NOT NULL,
      name TEXT,
      is_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );`,
  ];

  createStatements.forEach((stmt) => runNoSave(stmt));

  // Non-destructive migrations for user_profiles
  const profileMigrations = [
    "ALTER TABLE user_profiles ADD COLUMN id TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN full_profile_json TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN mobile TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN age INTEGER;",
    "ALTER TABLE user_profiles ADD COLUMN marital_status TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN district TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN taluk TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN urban_rural TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN education_level TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN employment_status TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN occupation TEXT;",
    "ALTER TABLE user_profiles ADD COLUMN family_size INTEGER;",
    "ALTER TABLE user_profiles ADD COLUMN profile_completed INTEGER DEFAULT 0;",
    "ALTER TABLE user_profiles ADD COLUMN created_at TEXT;",
  ];
  profileMigrations.forEach((sql) => {
    try {
      runNoSave(sql);
    } catch {
      // Column already exists
    }
  });

  try {
    runNoSave("CREATE UNIQUE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);");
  } catch {
    // Index already exists or legacy duplicate guard
  }

  // Backfill missing ids on legacy user_profiles rows without deleting data
  const missingIds = all("SELECT user_id FROM user_profiles WHERE id IS NULL OR id = '';");
  missingIds.forEach((row) => {
    runNoSave("UPDATE user_profiles SET id = ? WHERE user_id = ?;", [uuidv4(), row.user_id]);
  });

  // Archive stale/non-scheme rows and ensure every active scheme has an application_url
  runNoSave(`
    UPDATE schemes
    SET is_active = 0
    WHERE is_active = 1 AND (
      source_portal = 'apisetu'
      OR (official_url LIKE '%youtu.be%' OR official_url LIKE '%youtube.com%')
      OR name IN (
        'Department Wise', 'Services to Govt', 'Child Welfare', 'Woman welfare',
        '958Online Services', '5,816Government Schemes', '33Important Services',
        'Track Your Payment', 'Aadhaar Seva Kendra', 'Check Aadhaar Seeding Status',
        'Check UDID details', 'How to seed Aadhaar with the Bank Account',
        'How to fill Registration Form', 'Registration Form', 'Know your AISHE Code',
        'UDISE+ website details', 'Nodal Officers (Scheme-wise)', 'Grievance Redressal Officers (GROs)',
        'Benefits & Social development', 'Health & Wellness', 'Housing & Local services',
        'Welfare of Families', 'Find Personalised Schemes',
        'Grievance Registration', 'Nodal Officers (District-wise )',
        'List of Applicants Processed for Scholarships', 'Find Institutes on NSP',
        'Scholarship Eligibility'
      )
    );
  `);

  // Backfill structured eligibility rules for flagship latest schemes where missing
  const structuredRules = [
    ["tn_govt-kalaignar-magalir-urimai", { gender: ["Female"], minimum_age: 21, max_income_lakhs: 2.5, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["tn_govt-pudhumai-penn", { gender: ["Female"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }],
    ["tn_schemes_php-tamil-pudhalvan", { gender: ["Male"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }],
    ["tn_schemes_php-free-bus-travel", { gender: ["Female", "Other"], state: "Tamil Nadu" }],
    ["tn_scheme-cm-breakfast", { gender: ["Any"], student_required: true, minimum_age: 5, maximum_age: 12, state: "Tamil Nadu" }],
    ["tn_scheme-naan-mudhalvan", { gender: ["Any"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }],
    ["tn_adi_dravidar-post-matric-scholarship", { gender: ["Any"], student_required: true, caste_categories: ["SC", "SCA", "ST"], max_income_lakhs: 2.5, education_level: "higher_secondary", state: "Tamil Nadu" }],
    ["tn_adi_dravidar-free-house-site-patta", { gender: ["Any"], caste_categories: ["SC", "SCA", "ST"], max_income_lakhs: 2.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["tn_agri-kuruvai-package", { gender: ["Any"], farmer_required: true, occupation: ["Farmer", "Agricultural Labourer"], state: "Tamil Nadu" }],
    ["tn_agri-free-electricity", { gender: ["Any"], farmer_required: true, occupation: ["Farmer", "Agricultural Labourer"], state: "Tamil Nadu" }],
    ["tn_esevai-certificate-services", { gender: ["Any"], state: "Tamil Nadu" }],
    ["tn_nega-makkal-seva", { gender: ["Any"], state: "Tamil Nadu" }],
    ["tnsssp-indira-gandhi-old-age-pension", { gender: ["Any"], minimum_age: 60, max_income_lakhs: 1.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["tnsssp-destitute-widow-pension", { gender: ["Any"], widow_or_disability_required: true, max_income_lakhs: 1.2, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["india_gov-pm-awas-yojana", { gender: ["Any"], minimum_age: 18, max_income_lakhs: 6.0, housing_type: ["Rent", "Other", "Kutcha"], income_category: ["BPL", "Low Income"] }],
    ["india_gov-pm-jan-dhan", { gender: ["Any"], minimum_age: 10 }],
    ["social_welfare-moovalur-marriage-assist", { gender: ["Female"], minimum_age: 18, max_income_lakhs: 1.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["social_welfare-working-women-hostel", { gender: ["Female"], minimum_age: 18, state: "Tamil Nadu" }],
    ["tn_health-cmchis", { gender: ["Any"], max_income_lakhs: 1.2, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }],
    ["tn_health-makkalai-thedi-maruthuvam", { gender: ["Any"], minimum_age: 18, state: "Tamil Nadu" }],
    ["mgnregs-001", { gender: ["Any"], minimum_age: 18, urban_rural: "Rural", income_category: ["BPL", "Low Income"] }],
  ];
  structuredRules.forEach(([schemeId, rules]) => {
    runNoSave("UPDATE schemes SET eligibility_structured = ? WHERE scheme_id = ?;", [JSON.stringify(rules), schemeId]);
  });

  runNoSave(`
    UPDATE schemes
    SET application_url = official_url
    WHERE is_active = 1
      AND (application_url IS NULL OR application_url = '')
      AND official_url IS NOT NULL AND official_url != '';
  `);

  // Repair known dead/404/ENOTFOUND portal URLs with verified working official websites
  const urlRepairs = [
    ["https://www.tn.gov.in/announcements", "https://www.tn.gov.in/"],
    ["https://www.tn.gov.in/go_view", "https://www.tn.gov.in/department/"],
    ["https://www.tn.gov.in/scheme", "https://www.tn.gov.in/schemes.php"],
    ["https://www.tnsssp.tn.gov.in/", "https://www.tnesevai.tn.gov.in/"],
    ["https://rights.tn.gov.in", "https://scd.tn.gov.in/"],
    ["https://pmjay.gov.in", "https://beneficiary.nha.gov.in/"],
    ["https://nreganet.nic.in", "https://nrega.nic.in/"],
    ["https://www.indiapost.gov.in/Financial/Pages/Content/SCCF.aspx", "https://www.indiapost.gov.in/"],
    ["https://www.india.gov.in/sukanya-samriddhi-yojna", "https://www.india.gov.in/"],
    ["https://www.tnesevai.tn.gov.in", "https://www.tnesevai.tn.gov.in/"],
  ];
  urlRepairs.forEach(([brokenUrl, workingUrl]) => {
    runNoSave("UPDATE schemes SET application_url = ? WHERE application_url = ?;", [workingUrl, brokenUrl]);
    runNoSave("UPDATE schemes SET official_url = ? WHERE official_url = ?;", [workingUrl, brokenUrl]);
  });
  runNoSave("UPDATE schemes SET application_url = 'https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx' WHERE application_url IN ('https://www.tnsocialwelfare.tn.gov.in/', 'https://www.tnesevai.tn.gov.in/', 'https://www.tnesevai.tn.gov.in');");

  // Direct scheme-specific registration/application form URL overrides (never leave on generic homepage)
  const directRegistrationUrls = [
    ["tn_govt-kalaignar-magalir-urimai", "https://kmut.tn.gov.in/"],
    ["tn-magalir-urimai-001", "https://kmut.tn.gov.in/"],
    ["tn_govt-pudhumai-penn", "https://umis.tn.gov.in/"],
    ["tn-pudhumaipenn-001", "https://umis.tn.gov.in/"],
    ["tn_schemes_php-tamil-pudhalvan", "https://umis.tn.gov.in/"],
    ["tn-tamil-pudhalvan-001", "https://umis.tn.gov.in/"],
    ["tn_scheme-naan-mudhalvan", "https://portal.naanmudhalvan.tn.gov.in/"],
    ["tn-naanmudhalvan-001", "https://portal.naanmudhalvan.tn.gov.in/"],
    ["tn_adi_dravidar-post-matric-scholarship", "https://ssp.tn.gov.in/"],
    ["tn_adi_dravidar-scholarships", "https://ssp.tn.gov.in/"],
    ["tn_nega-tamil-nadu-state-scholarship-portal-tnss", "https://ssp.tn.gov.in/"],
    ["tn_agri-kuruvai-package", "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register"],
    ["tn_agri-free-electricity", "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register"],
    ["tn-uzhavar-pathukappu-001", "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register"],
    ["tn-agri-equipment-subsidy-001", "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register"],
    ["tn-kuruvai-package-001", "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register"],
    ["tn_health-cmchis", "https://www.cmchistn.com/"],
    ["tn-cmchis-001", "https://www.cmchistn.com/"],
    ["tn_health-makkalai-thedi-maruthuvam", "https://picme3.tn.gov.in/"],
    ["tn-muthulakshmi-maternity-001", "https://picme3.tn.gov.in/"],
    ["tn_adi_dravidar-free-house-site-patta", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["india_gov-pm-awas-yojana", "https://pmaymis.gov.in/"],
    ["pmay-gramin-001", "https://pmayg.nic.in/"],
    ["india_gov-pm-jan-dhan", "https://pmjdy.gov.in/e-doc/AccountOpeningForm-English.pdf"],
    ["india_gov-pradhan-mantri-anusuchit-jaati-abhyuday-", "https://pmajay.dosje.gov.in/"],
    ["pmkisan-001", "https://pmkisan.gov.in/RegistrationFormupdated.aspx"],
    ["sss-001", "https://www.nsiindia.gov.in/"],
    ["nsp-001", "https://scholarships.gov.in/ApplicationForm/"],
    ["social_welfare-chief-minister-s-girl-child-protection-s", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["social_welfare-marriage-assistance-schemes", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["social_welfare-free-supply-of-sewing-machine-scheme", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["social_welfare-third-genders-pension-scheme", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["social_welfare-senior-citizen-welfare", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["differently_abled-maintenance-allowance-scheme-for-differe", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["differently_abled-marriage-assistance-scheme-for-different", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["differently_abled-retrofitted-petrol-scooters-scheme-for-p", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
    ["differently_abled-unemployment-allowance-scheme-for-differ", "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"],
  ];
  directRegistrationUrls.forEach(([schemeId, regUrl]) => {
    runNoSave("UPDATE schemes SET application_url = ? WHERE scheme_id = ?;", [regUrl, schemeId]);
  });

  // Backfill users.name from saved profile if user still has default placeholder name
  runNoSave(`
    UPDATE users
    SET name = (SELECT p.name FROM user_profiles p WHERE p.user_id = users.user_id)
    WHERE (name IS NULL OR name = '' OR name = 'User')
      AND EXISTS (SELECT 1 FROM user_profiles p WHERE p.user_id = users.user_id AND p.name IS NOT NULL AND p.name != '');
  `);

  const sources = [
    ...OFFICIAL_PORTAL_SOURCES.map((s) => ({
      source_id: s.source_id,
      name: s.name,
      url: s.url,
      type: s.type,
    })),
    { source_id: "tn_open_data", name: "TN Open Government Data Portal", url: "https://www.tn.data.gov.in", type: "api" },
    { source_id: "tn_school_edu", name: "School Education Department", url: "https://www.schooleducation.tn.gov.in", type: "scrape" },
    { source_id: "tn_bcmbc", name: "BC, MBC & Minorities Welfare Dept", url: "https://www.bcmbcmw.tn.gov.in", type: "scrape" },
    { source_id: "rural_dev", name: "Rural Development & Panchayat Raj", url: "https://www.tnrd.tn.gov.in", type: "scrape" },
    { source_id: "differently_abled", name: "Welfare of Differently Abled Persons", url: "https://scd.tn.gov.in", type: "scrape" },
    { source_id: "tn_rights", name: "Tamil Nadu Social Protection (TN-RIGHTS)", url: "https://rights.tn.gov.in", type: "scrape" },
  ];

  const initialGovApplications = [
    ["MAGALIR-2026-TN-001245", "Kalaignar Magalir Urimai Thittam", "Applied", "Application submitted to District Social Welfare Officer"],
    ["CMCHIS-2025-TN-048210", "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS)", "Approved", "CMCHIS card issued, coverage active"],
    ["ESEVAI-2025-TN-011092", "Pudhumai Penn Scheme", "Pending documents", "Upload college enrollment certificate"],
    ["TNSDC-2025-TN-00341", "Naan Mudhalvan", "Under Review", "Skill assessment pending at TNSDC centre"],
  ];

  const insertSourceSql = `INSERT OR IGNORE INTO data_sources (
    source_id, name, url, type, is_enabled, status, schemes_count, error_message, last_checked_at, last_success_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;

  const updateSourceMetaSql = `UPDATE data_sources SET name = ?, url = ?, type = ? WHERE source_id = ?;`;

  const insertGovAppSql = `INSERT OR REPLACE INTO government_applications (
    application_number, scheme_name, status, remarks
  ) VALUES (?, ?, ?, ?);`;

  sources.forEach((source) => {
    runNoSave(insertSourceSql, [
      source.source_id,
      source.name,
      source.url,
      source.type,
      1,
      "unknown",
      0,
      null,
      null,
      null,
    ]);
    runNoSave(updateSourceMetaSql, [source.name, source.url, source.type, source.source_id]);
  });

  initialGovApplications.forEach(([num, scheme, status, remarks]) => {
    runNoSave(insertGovAppSql, [num, scheme, status, remarks]);
  });

  persistDb();
}

function upsertScheme(scheme) {
  const now = new Date().toISOString();
  const schemeId = scheme.scheme_id || uuidv4();
  const existing = get("SELECT * FROM schemes WHERE scheme_id = ?;", [schemeId]);

  const payload = {
    scheme_id: schemeId,
    name: scheme.name,
    name_hindi: scheme.name_hindi || null,
    ministry: scheme.ministry || null,
    department: scheme.department || null,
    category: scheme.category || "General",
    sector: scheme.sector || "General",
    description: scheme.description || null,
    description_simple: scheme.description_simple || null,
    eligibility_text: scheme.eligibility_text || null,
    eligibility_structured: normalizeJsonField(scheme.eligibility_structured),
    benefits_text: scheme.benefits_text || null,
    benefits_amount: scheme.benefits_amount || null,
    required_documents: normalizeArrayField(scheme.required_documents),
    application_process: scheme.application_process || null,
    official_url: scheme.official_url || null,
    application_url: scheme.application_url || null,
    helpline: scheme.helpline || null,
    source_portal: scheme.source_portal || "manual",
    is_active: scheme.is_active !== undefined ? scheme.is_active : 1,
    updated_at: now,
    last_synced_at: now,
  };

  if (existing) {
    const trackedFields = ["eligibility_text", "benefits_text", "benefits_amount", "required_documents", "is_active"];
    const changedFields = [];

    trackedFields.forEach((field) => {
      const existingValue = existing[field] === undefined || existing[field] === null ? null : existing[field];
      const newValue = payload[field] === undefined || payload[field] === null ? null : payload[field];
      if (existingValue !== newValue) {
        changedFields.push(field);
        run(
          `INSERT INTO scheme_versions (version_id, scheme_id, field_changed, old_value, new_value, changed_at) VALUES (?, ?, ?, ?, ?, ?);`,
          [uuidv4(), schemeId, field, existingValue, newValue, now]
        );
      }
    });

    run(
      `UPDATE schemes SET
        name = ?,
        name_hindi = ?,
        ministry = ?,
        department = ?,
        category = ?,
        sector = ?,
        description = ?,
        description_simple = ?,
        eligibility_text = ?,
        eligibility_structured = ?,
        benefits_text = ?,
        benefits_amount = ?,
        required_documents = ?,
        application_process = ?,
        official_url = ?,
        application_url = ?,
        helpline = ?,
        source_portal = ?,
        is_active = ?,
        updated_at = ?,
        last_synced_at = ?
      WHERE scheme_id = ?;`,
      [
        payload.name,
        payload.name_hindi,
        payload.ministry,
        payload.department,
        payload.category,
        payload.sector,
        payload.description,
        payload.description_simple,
        payload.eligibility_text,
        payload.eligibility_structured,
        payload.benefits_text,
        payload.benefits_amount,
        payload.required_documents,
        payload.application_process,
        payload.official_url,
        payload.application_url,
        payload.helpline,
        payload.source_portal,
        payload.is_active,
        payload.updated_at,
        payload.last_synced_at,
        schemeId,
      ]
    );

    return { action: "updated", changedFields };
  }

  run(
    `INSERT INTO schemes (
      scheme_id,
      name,
      name_hindi,
      ministry,
      department,
      category,
      sector,
      description,
      description_simple,
      eligibility_text,
      eligibility_structured,
      benefits_text,
      benefits_amount,
      required_documents,
      application_process,
      official_url,
      application_url,
      helpline,
      source_portal,
      is_active,
      created_at,
      updated_at,
      last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      payload.scheme_id,
      payload.name,
      payload.name_hindi,
      payload.ministry,
      payload.department,
      payload.category,
      payload.sector,
      payload.description,
      payload.description_simple,
      payload.eligibility_text,
      payload.eligibility_structured,
      payload.benefits_text,
      payload.benefits_amount,
      payload.required_documents,
      payload.application_process,
      payload.official_url,
      payload.application_url,
      payload.helpline,
      payload.source_portal,
      payload.is_active,
      now,
      payload.updated_at,
      payload.last_synced_at,
    ]
  );

  return { action: "inserted" };
}

function getSchemes({ sector, search, sourcePortal, latestOnly = true, limit = 50, offset = 0, activeOnly = true } = {}) {
  const filters = [];
  const params = [];

  if (activeOnly) {
    filters.push("is_active = 1");
    filters.push("((application_url IS NOT NULL AND application_url != '') OR (official_url IS NOT NULL AND official_url != ''))");
  }

  if (latestOnly) {
    filters.push(`(
      source_portal = 'manual'
      OR substr(COALESCE(last_synced_at, updated_at), 1, 10) >= (
        SELECT COALESCE(MAX(substr(last_synced_at, 1, 10)), '1970-01-01')
        FROM schemes
        WHERE is_active = 1 AND last_synced_at IS NOT NULL
      )
    )`);
  }

  if (sector && sector !== "All") {
    filters.push("sector = ?");
    params.push(sector);
  }

  if (sourcePortal && sourcePortal !== "All") {
    filters.push("source_portal = ?");
    params.push(sourcePortal);
  }

  if (search) {
    filters.push("(LOWER(name) LIKE ? OR LOWER(ministry) LIKE ? OR LOWER(description) LIKE ?)");
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  params.push(limit, offset);

  return all(
    `SELECT * FROM schemes ${whereClause} ORDER BY COALESCE(last_synced_at, updated_at) DESC, updated_at DESC LIMIT ? OFFSET ?;`,
    params
  );
}

function getSchemeById(id) {
  return get(`SELECT * FROM schemes WHERE scheme_id = ?;`, [id]);
}

function getSchemeStats() {
  const latestActive = getSchemes({ activeOnly: true, latestOnly: true, limit: 1000 });
  const active = latestActive.length;
  const archived = get("SELECT COUNT(*) as count FROM schemes WHERE is_active = 0;").count;
  const recent = get(
    "SELECT COUNT(*) as count FROM schemes WHERE is_active = 1 AND updated_at > ?;",
    [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()]
  ).count;

  const categoryCounts = new Map();
  latestActive.forEach((s) => {
    const sec = s.sector || "General";
    categoryCounts.set(sec, (categoryCounts.get(sec) || 0) + 1);
  });
  const byCategory = Array.from(categoryCounts.entries())
    .map(([sector, count]) => ({ sector, count }))
    .sort((a, b) => a.sector.localeCompare(b.sector));

  return {
    total: active,
    active,
    archived,
    recentlyUpdated: recent,
    byCategory,
    departments: 38,
    languages: 2,
  };
}

function archiveScheme(schemeId) {
  run(`UPDATE schemes SET is_active = 0, updated_at = ? WHERE scheme_id = ?;`, [new Date().toISOString(), schemeId]);
}

function createSyncLog(logId, source, syncType) {
  run(
    `INSERT INTO sync_logs (
      log_id, source, sync_type, status, schemes_found, schemes_added, schemes_updated, schemes_archived, errors, started_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [logId, source, syncType, "running", 0, 0, 0, 0, "[]", new Date().toISOString(), null]
  );
}

function updateSyncLog(logId, data) {
  run(
    `UPDATE sync_logs SET
      status = ?,
      schemes_found = ?,
      schemes_added = ?,
      schemes_updated = ?,
      schemes_archived = ?,
      errors = ?,
      completed_at = ?
    WHERE log_id = ?;`,
    [
      data.status,
      data.schemesFound,
      data.schemesAdded,
      data.schemesUpdated,
      data.schemesArchived,
      JSON.stringify(data.errors || []),
      new Date().toISOString(),
      logId,
    ]
  );
}

function getSyncLogs(limit = 20) {
  return all(`SELECT * FROM sync_logs ORDER BY started_at DESC LIMIT ?;`, [limit]);
}

function getLatestSyncLog() {
  return get(`SELECT * FROM sync_logs ORDER BY started_at DESC LIMIT 1;`);
}

function updateSourceStatus(sourceId, status, schemesCount, errorMsg) {
  const now = new Date().toISOString();
  const existing = get(`SELECT source_id, last_success_at FROM data_sources WHERE source_id = ?;`, [sourceId]);

  if (existing) {
    run(
      `UPDATE data_sources SET
        status = ?,
        schemes_count = ?,
        error_message = ?,
        last_checked_at = ?,
        last_success_at = ?
      WHERE source_id = ?;`,
      [status, schemesCount || 0, errorMsg || null, now, status === "ok" ? now : existing.last_success_at, sourceId]
    );
  } else {
    run(
      `INSERT INTO data_sources (
        source_id, name, url, type, is_enabled, status, schemes_count, error_message, last_checked_at, last_success_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [sourceId, sourceId, null, null, 1, status, schemesCount || 0, errorMsg || null, now, status === "ok" ? now : null]
    );
  }
}

function getDataSources() {
  return all(`SELECT * FROM data_sources ORDER BY name;`);
}

function insertNotification(notif) {
  run(
    `INSERT INTO notifications (
      notif_id, scheme_id, type, title, message, is_read, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      notif.notif_id || uuidv4(),
      notif.scheme_id || null,
      notif.type,
      notif.title,
      notif.message,
      notif.is_read !== undefined ? notif.is_read : 0,
      new Date().toISOString(),
    ]
  );
}

function getNotifications(unreadOnly = false) {
  const whereClause = unreadOnly ? "WHERE n.is_read = 0" : "";
  return all(
    `SELECT n.*, s.name AS scheme_name FROM notifications n
     LEFT JOIN schemes s ON n.scheme_id = s.scheme_id
     ${whereClause}
     ORDER BY n.created_at DESC;`
  );
}

function getUnreadNotificationCount() {
  return get(`SELECT COUNT(*) as count FROM notifications WHERE is_read = 0;`).count;
}

function markNotificationRead(notifId) {
  run(`UPDATE notifications SET is_read = 1 WHERE notif_id = ?;`, [notifId]);
}

function markAllNotificationsRead() {
  run(`UPDATE notifications SET is_read = 1 WHERE is_read = 0;`);
}

function createApplication(app) {
  run(
    `INSERT INTO applications (
      application_id, user_id, scheme_name, application_number, submission_date, status, remarks, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      app.application_id || uuidv4(),
      app.user_id || "default_user",
      app.scheme_name,
      app.application_number,
      app.submission_date,
      app.status || "Applied",
      app.remarks || null,
      new Date().toISOString(),
      new Date().toISOString(),
    ]
  );
}

function getApplications(userId = "default_user") {
  return all(
    `SELECT * FROM applications WHERE user_id = ? ORDER BY submission_date DESC;`,
    [userId]
  );
}

function getApplicationById(appId) {
  return get(`SELECT * FROM applications WHERE application_id = ?;`, [appId]);
}

function updateApplication(appId, status, remarks, submissionDate, appNum) {
  run(
    `UPDATE applications SET status = ?, remarks = ?, submission_date = ?, application_number = ?, updated_at = ? WHERE application_id = ?;`,
    [status, remarks || null, submissionDate, appNum, new Date().toISOString(), appId]
  );
}

function deleteApplication(appId) {
  run(`DELETE FROM applications WHERE application_id = ?;`, [appId]);
}

function addApplicationFile(fileId, appId, fileName, filePath) {
  run(
    `INSERT INTO application_files (file_id, application_id, file_name, file_path, upload_date) VALUES (?, ?, ?, ?, ?);`,
    [fileId, appId, fileName, filePath, new Date().toISOString()]
  );
}

function getApplicationFiles(appId) {
  return all(
    `SELECT * FROM application_files WHERE application_id = ? ORDER BY upload_date DESC;`,
    [appId]
  );
}

function getGovApplications() {
  return all(`SELECT * FROM government_applications ORDER BY application_number;`);
}

function upsertGovApplication(num, scheme, status, remarks) {
  const existing = get(`SELECT application_number FROM government_applications WHERE application_number = ?;`, [num]);
  if (existing) {
    run(
      `UPDATE government_applications SET scheme_name = ?, status = ?, remarks = ? WHERE application_number = ?;`,
      [scheme, status, remarks || null, num]
    );
  } else {
    run(
      `INSERT INTO government_applications (application_number, scheme_name, status, remarks) VALUES (?, ?, ?, ?);`,
      [num, scheme, status, remarks || null]
    );
  }
}

function getGovApplicationByNumber(num) {
  return get(`SELECT * FROM government_applications WHERE application_number = ?;`, [num]);
}

function hasFilledValue(val) {
  if (val === undefined || val === null) return false;
  if (typeof val === "string") return val.trim().length > 0;
  return true;
}

function getProfileCompletion(profile) {
  if (!profile) {
    return {
      exists: false,
      isComplete: false,
      percentage: 0,
      filledCount: 0,
      totalCount: 14,
      missingFields: ["Full name", "Date of birth / Age", "Gender", "District", "Annual family income"],
    };
  }

  const checks = [
    { label: "Full name", ok: hasFilledValue(profile.name) },
    { label: "Date of birth / Age", ok: hasFilledValue(profile.dob) || hasFilledValue(profile.age) },
    { label: "Gender", ok: hasFilledValue(profile.gender) },
    { label: "Mobile number", ok: hasFilledValue(profile.mobile) },
    { label: "Marital status", ok: hasFilledValue(profile.marital || profile.marital_status) },
    { label: "District", ok: hasFilledValue(profile.district) },
    { label: "Taluk", ok: hasFilledValue(profile.taluk) },
    { label: "Rural / Urban", ok: hasFilledValue(profile.urban_rural) },
    { label: "Annual family income", ok: hasFilledValue(profile.annual_income) },
    { label: "Family size", ok: hasFilledValue(profile.familySize || profile.family_size) },
    { label: "Education qualification", ok: hasFilledValue(profile.education || profile.education_level) },
    { label: "Education status", ok: hasFilledValue(profile.education_status) },
    { label: "Employment status", ok: hasFilledValue(profile.employment_status) },
    { label: "Occupation", ok: hasFilledValue(profile.occupation) },
  ];

  const filledCount = checks.filter((c) => c.ok).length;
  const percentage = Math.round((filledCount / checks.length) * 100);
  const essentialOk =
    hasFilledValue(profile.name) &&
    (hasFilledValue(profile.dob) || hasFilledValue(profile.age)) &&
    hasFilledValue(profile.gender) &&
    hasFilledValue(profile.district) &&
    hasFilledValue(profile.annual_income);

  const missingFields = checks.filter((c) => !c.ok).map((c) => c.label);

  return {
    exists: true,
    isComplete: essentialOk,
    percentage,
    filledCount,
    totalCount: checks.length,
    missingFields,
  };
}

function formatProfileRow(row) {
  if (!row) return null;
  let parsed = {};
  if (row.full_profile_json) {
    try {
      parsed = JSON.parse(row.full_profile_json) || {};
    } catch {
      parsed = {};
    }
  }

  const merged = {
    ...parsed,
    id: row.id || parsed.id || null,
    user_id: row.user_id,
    name: row.name ?? parsed.name ?? null,
    dob: row.dob ?? parsed.dob ?? null,
    age: row.age ?? parsed.age ?? null,
    gender: row.gender ?? parsed.gender ?? null,
    mobile: row.mobile ?? parsed.mobile ?? null,
    marital: parsed.marital ?? row.marital_status ?? null,
    district: row.district ?? parsed.district ?? null,
    taluk: row.taluk ?? parsed.taluk ?? null,
    urban_rural: row.urban_rural ?? parsed.urban_rural ?? null,
    address: row.address ?? parsed.address ?? null,
    pan_number: row.pan_number ?? parsed.pan_number ?? null,
    annual_income: row.annual_income ?? parsed.annual_income ?? null,
    familySize: parsed.familySize ?? (row.family_size !== null && row.family_size !== undefined ? String(row.family_size) : undefined),
    education: parsed.education ?? row.education_level ?? null,
    employment_status: row.employment_status ?? parsed.employment_status ?? null,
    occupation: row.occupation ?? parsed.occupation ?? null,
    category: row.category ?? parsed.category ?? null,
    created_at: row.created_at || parsed.created_at || null,
    updated_at: row.updated_at || null,
  };
  delete merged.full_profile_json;
  return merged;
}

function getUserProfile(userId) {
  const row = get(`SELECT * FROM user_profiles WHERE user_id = ?;`, [userId]);
  return formatProfileRow(row);
}

function buildProfileColumns(profile) {
  const cleanJsonPayload = { ...profile };
  delete cleanJsonPayload.full_profile_json;
  const completion = getProfileCompletion(cleanJsonPayload);
  const parsedAge = profile.age !== undefined && profile.age !== "" ? parseInt(profile.age, 10) : null;
  const parsedFamilySize =
    profile.familySize !== undefined && profile.familySize !== ""
      ? parseInt(profile.familySize, 10)
      : profile.family_size !== undefined && profile.family_size !== ""
        ? parseInt(profile.family_size, 10)
        : null;
  const parsedIncome =
    profile.annual_income !== undefined && profile.annual_income !== ""
      ? parseInt(profile.annual_income, 10)
      : null;

  return {
    fullJson: JSON.stringify(cleanJsonPayload),
    name: profile.name || null,
    dob: profile.dob || null,
    age: Number.isFinite(parsedAge) ? parsedAge : null,
    gender: profile.gender || null,
    mobile: profile.mobile || null,
    marital_status: profile.marital || profile.marital_status || null,
    district: profile.district || null,
    taluk: profile.taluk || null,
    urban_rural: profile.urban_rural || null,
    address: profile.address || null,
    pan_number: profile.pan_number || null,
    annual_income: Number.isFinite(parsedIncome) ? parsedIncome : (profile.annual_income || null),
    family_size: Number.isFinite(parsedFamilySize) ? parsedFamilySize : null,
    education_level: profile.education || profile.education_level || null,
    employment_status: profile.employment_status || null,
    occupation: profile.occupation || null,
    category: profile.category || profile.community || null,
    profile_completed: completion.isComplete ? 1 : 0,
  };
}

function syncUserNameFromProfile(userId, name) {
  if (!name || typeof name !== "string" || !name.trim()) return;
  const user = findUserById(userId);
  if (user) {
    run(`UPDATE users SET name = ?, updated_at = ? WHERE user_id = ?;`, [
      name.trim(),
      new Date().toISOString(),
      userId,
    ]);
  }
}

function createUserProfile(userId, profile) {
  const user = findUserById(userId);
  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }
  const existing = get(`SELECT user_id FROM user_profiles WHERE user_id = ?;`, [userId]);
  if (existing) {
    throw new Error("PROFILE_ALREADY_EXISTS");
  }

  const now = new Date().toISOString();
  const profileId = uuidv4();
  const payload = { ...profile, user_id: userId, mobile: profile.mobile || user.mobile };
  const cols = buildProfileColumns(payload);

  run(
    `INSERT INTO user_profiles (
      id, user_id, name, dob, age, gender, mobile, marital_status,
      district, taluk, urban_rural, address, pan_number, annual_income,
      family_size, education_level, employment_status, occupation, category,
      profile_completed, full_profile_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      profileId,
      userId,
      cols.name,
      cols.dob,
      cols.age,
      cols.gender,
      cols.mobile,
      cols.marital_status,
      cols.district,
      cols.taluk,
      cols.urban_rural,
      cols.address,
      cols.pan_number,
      cols.annual_income,
      cols.family_size,
      cols.education_level,
      cols.employment_status,
      cols.occupation,
      cols.category,
      cols.profile_completed,
      cols.fullJson,
      now,
      now,
    ]
  );

  syncUserNameFromProfile(userId, cols.name);
  return getUserProfile(userId);
}

function updateUserProfile(userId, profile) {
  const existing = getUserProfile(userId);
  if (!existing) {
    return null;
  }

  const merged = { ...existing, ...profile, user_id: userId };
  const cols = buildProfileColumns(merged);
  const now = new Date().toISOString();

  run(
    `UPDATE user_profiles SET
      id = COALESCE(id, ?),
      name = ?, dob = ?, age = ?, gender = ?, mobile = ?, marital_status = ?,
      district = ?, taluk = ?, urban_rural = ?, address = ?, pan_number = ?, annual_income = ?,
      family_size = ?, education_level = ?, employment_status = ?, occupation = ?, category = ?,
      profile_completed = ?, full_profile_json = ?, updated_at = ?
    WHERE user_id = ?;`,
    [
      existing.id || uuidv4(),
      cols.name,
      cols.dob,
      cols.age,
      cols.gender,
      cols.mobile,
      cols.marital_status,
      cols.district,
      cols.taluk,
      cols.urban_rural,
      cols.address,
      cols.pan_number,
      cols.annual_income,
      cols.family_size,
      cols.education_level,
      cols.employment_status,
      cols.occupation,
      cols.category,
      cols.profile_completed,
      cols.fullJson,
      now,
      userId,
    ]
  );

  syncUserNameFromProfile(userId, cols.name);
  return getUserProfile(userId);
}

function upsertUserProfile(profile) {
  const existing = getUserProfile(profile.user_id);
  if (existing) {
    return updateUserProfile(profile.user_id, profile);
  }

  const now = new Date().toISOString();
  const profileId = uuidv4();
  const cols = buildProfileColumns(profile);

  run(
    `INSERT INTO user_profiles (
      id, user_id, name, dob, age, gender, mobile, marital_status,
      district, taluk, urban_rural, address, pan_number, annual_income,
      family_size, education_level, employment_status, occupation, category,
      profile_completed, full_profile_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      profileId,
      profile.user_id,
      cols.name,
      cols.dob,
      cols.age,
      cols.gender,
      cols.mobile,
      cols.marital_status,
      cols.district,
      cols.taluk,
      cols.urban_rural,
      cols.address,
      cols.pan_number,
      cols.annual_income,
      cols.family_size,
      cols.education_level,
      cols.employment_status,
      cols.occupation,
      cols.category,
      cols.profile_completed,
      cols.fullJson,
      now,
      now,
    ]
  );

  syncUserNameFromProfile(profile.user_id, cols.name);
  return getUserProfile(profile.user_id);
}

function saveUserDocument(doc) {
  run(
    `INSERT INTO user_documents (id, user_id, document_type, file_path, extracted_data, upload_date) VALUES (?, ?, ?, ?, ?, ?);`,
    [
      uuidv4(),
      doc.user_id,
      doc.document_type,
      doc.file_path,
      doc.extracted_data || "{}",
      new Date().toISOString(),
    ]
  );
}

function getUserDocuments(userId) {
  return all(
    `SELECT * FROM user_documents WHERE user_id = ? ORDER BY upload_date DESC;`,
    [userId]
  );
}

function getUserDocumentChecklist(userId) {
  return all(
    `SELECT id, user_id, scheme_id, document_name, status, updated_at
     FROM user_document_checklist
     WHERE user_id = ?
     ORDER BY updated_at DESC;`,
    [userId]
  );
}

function upsertDocumentChecklistItem(userId, { scheme_id, document_name, status }) {
  const cleanSchemeId = String(scheme_id || "").trim();
  const cleanDocName = String(document_name || "").trim();
  const cleanStatus = status === "ready" ? "ready" : "pending";
  const now = new Date().toISOString();

  const existing = get(
    `SELECT id FROM user_document_checklist WHERE user_id = ? AND scheme_id = ? AND document_name = ?;`,
    [userId, cleanSchemeId, cleanDocName]
  );

  if (existing) {
    run(
      `UPDATE user_document_checklist SET status = ?, updated_at = ? WHERE id = ?;`,
      [cleanStatus, now, existing.id]
    );
  } else {
    run(
      `INSERT INTO user_document_checklist (id, user_id, scheme_id, document_name, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [uuidv4(), userId, cleanSchemeId, cleanDocName, cleanStatus, now]
    );
  }

  return get(
    `SELECT id, user_id, scheme_id, document_name, status, updated_at
     FROM user_document_checklist
     WHERE user_id = ? AND scheme_id = ? AND document_name = ?;`,
    [userId, cleanSchemeId, cleanDocName]
  );
}

function getDistinctSectors() {
  return all(`SELECT DISTINCT sector FROM schemes WHERE is_active = 1 ORDER BY sector;`);
}

function findUserByPhone(phoneE164) {
  return get(
    `SELECT user_id, country_code, mobile, phone_e164, name, is_verified, created_at, updated_at, last_login_at
     FROM users WHERE phone_e164 = ?;`,
    [phoneE164]
  );
}

function findUserById(userId) {
  return get(
    `SELECT user_id, country_code, mobile, phone_e164, name, is_verified, created_at, updated_at, last_login_at
     FROM users WHERE user_id = ?;`,
    [userId]
  );
}

function upsertAuthUser({ countryCode = "+91", mobile, phoneE164, name }) {
  const now = new Date().toISOString();
  const cleanName = typeof name === "string" && name.trim() ? name.trim() : null;
  const existing = findUserByPhone(phoneE164);

  if (existing) {
    const resolvedName = cleanName || existing.name || "User";
    run(
      `UPDATE users SET name = ?, is_verified = 1, updated_at = ?, last_login_at = ? WHERE user_id = ?;`,
      [resolvedName, now, now, existing.user_id]
    );
    return { user: findUserByPhone(phoneE164), isNewUser: false };
  }

  const userId = uuidv4();
  run(
    `INSERT INTO users (user_id, country_code, mobile, phone_e164, name, is_verified, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [userId, countryCode, mobile, phoneE164, cleanName || "User", 1, now, now, now]
  );
  return { user: findUserByPhone(phoneE164), isNewUser: true };
}

function createOrUpdateUser(params) {
  return upsertAuthUser(params).user;
}

module.exports = {
  initDb,
  getDb,
  all,
  get,
  run,
  upsertScheme,
  getSchemes,
  getSchemeById,
  getSchemeStats,
  archiveScheme,
  createSyncLog,
  updateSyncLog,
  getSyncLogs,
  getLatestSyncLog,
  updateSourceStatus,
  getDataSources,
  insertNotification,
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  createApplication,
  getApplications,
  getApplicationById,
  updateApplication,
  deleteApplication,
  addApplicationFile,
  getApplicationFiles,
  getGovApplications,
  upsertGovApplication,
  getGovApplicationByNumber,
  getUserProfile,
  getProfileCompletion,
  createUserProfile,
  updateUserProfile,
  upsertUserProfile,
  saveUserDocument,
  getUserDocuments,
  getUserDocumentChecklist,
  upsertDocumentChecklistItem,
  getDistinctSectors,
  findUserByPhone,
  findUserById,
  upsertAuthUser,
  createOrUpdateUser,
};
