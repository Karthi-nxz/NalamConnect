/**
 * SQLite Database Layer for Nalam Connect Backend
 *
 * Uses sql.js and a local SQLite file stored in backend/db/data.sqlite.
 */
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const initSqlJs = require("sql.js");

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
  ];

  createStatements.forEach((stmt) => runNoSave(stmt));

  // Migration: Add full_profile_json column to user_profiles table if it does not exist
  try {
    runNoSave("ALTER TABLE user_profiles ADD COLUMN full_profile_json TEXT;");
  } catch (err) {
    // Suppress error if column already exists
  }

  const sources = [
    { source_id: "tn_govt", name: "Tamil Nadu Government Portal", url: "https://www.tn.gov.in", type: "scrape" },
    { source_id: "tn_esevai", name: "Tamil Nadu e-Sevai Portal", url: "https://www.tnesevai.tn.gov.in", type: "scrape" },
    { source_id: "tn_open_data", name: "TN Open Government Data Portal", url: "https://www.tn.data.gov.in", type: "api" },
    { source_id: "social_welfare", name: "Social Welfare & Women Empowerment", url: "https://www.socialwelfare.tn.gov.in", type: "scrape" },
    { source_id: "tn_agri", name: "Agriculture Department", url: "https://www.agri.tn.gov.in", type: "scrape" },
    { source_id: "tn_health", name: "Health & Family Welfare Dept", url: "https://www.tnhealth.tn.gov.in", type: "scrape" },
    { source_id: "tn_school_edu", name: "School Education Department", url: "https://www.schooleducation.tn.gov.in", type: "scrape" },
    { source_id: "tn_bcmbc", name: "BC, MBC & Minorities Welfare Dept", url: "https://www.bcmbcmw.tn.gov.in", type: "scrape" },
    { source_id: "tn_adi_dravidar", name: "Adi Dravidar & Tribal Welfare", url: "https://www.adwelfare.tn.gov.in", type: "scrape" },
    { source_id: "tn_nega", name: "Tamil Nadu e-Governance Agency", url: "https://www.tnega.tn.gov.in", type: "scrape" },
  ];

  const initialGovApplications = [
    ["MAGALIR-2026-TN-001245", "Kalaignar Magalir Urimai Thittam", "Applied", "Application submitted to District Social Welfare Officer"],
    ["CMCHIS-2025-TN-048210", "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS)", "Approved", "CMCHIS card issued, coverage active"],
    ["ESEVAI-2025-TN-011092", "Pudhumai Penn Scheme", "Pending documents", "Upload college enrollment certificate"],
    ["TNSDC-2025-TN-00341", "Naan Mudhalvan", "Under Review", "Skill assessment pending at TNSDC centre"],
  ];

  const insertSourceSql = `INSERT OR REPLACE INTO data_sources (
    source_id, name, url, type, is_enabled, status, schemes_count, error_message, last_checked_at, last_success_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;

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

function getSchemes({ sector, search, limit = 50, offset = 0, activeOnly = true } = {}) {
  const filters = [];
  const params = [];

  if (activeOnly) {
    filters.push("is_active = 1");
  }

  if (sector && sector !== "All") {
    filters.push("sector = ?");
    params.push(sector);
  }

  if (search) {
    filters.push("LOWER(name) LIKE ?");
    params.push(`%${search.toLowerCase()}%`);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  params.push(limit, offset);

  return all(`SELECT * FROM schemes ${whereClause} ORDER BY updated_at DESC LIMIT ? OFFSET ?;`, params);
}

function getSchemeById(id) {
  return get(`SELECT * FROM schemes WHERE scheme_id = ?;`, [id]);
}

function getSchemeStats() {
  const active = get("SELECT COUNT(*) as count FROM schemes WHERE is_active = 1;").count;
  const archived = get("SELECT COUNT(*) as count FROM schemes WHERE is_active = 0;").count;
  const recent = get(
    "SELECT COUNT(*) as count FROM schemes WHERE updated_at > ?;",
    [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()]
  ).count;

  const byCategory = all(
    `SELECT sector as sector, COUNT(*) as count FROM schemes WHERE is_active = 1 GROUP BY sector ORDER BY sector;`
  );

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
  const existing = get(`SELECT source_id FROM data_sources WHERE source_id = ?;`, [sourceId]);

  if (existing) {
    run(
      `UPDATE data_sources SET
        status = ?,
        schemes_count = ?,
        error_message = ?,
        last_checked_at = ?,
        last_success_at = ?
      WHERE source_id = ?;`,
      [status, schemesCount || 0, errorMsg || null, now, status === "ok" ? now : null, sourceId]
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

function getUserProfile(userId) {
  const row = get(`SELECT * FROM user_profiles WHERE user_id = ?;`, [userId]);
  if (!row) return null;
  if (row.full_profile_json) {
    try {
      const parsed = JSON.parse(row.full_profile_json);
      return { ...parsed, ...row };
    } catch (e) {
      return row;
    }
  }
  return row;
}

function upsertUserProfile(profile) {
  const existing = get(`SELECT user_id FROM user_profiles WHERE user_id = ?;`, [profile.user_id]);
  const fullJson = JSON.stringify(profile);
  if (existing) {
    run(
      `UPDATE user_profiles SET name = ?, dob = ?, gender = ?, address = ?, pan_number = ?, annual_income = ?, category = ?, full_profile_json = ?, updated_at = ? WHERE user_id = ?;`,
      [
        profile.name || null,
        profile.dob || null,
        profile.gender || null,
        profile.address || null,
        profile.pan_number || null,
        profile.annual_income || null,
        profile.category || null,
        fullJson,
        new Date().toISOString(),
        profile.user_id,
      ]
    );
  } else {
    run(
      `INSERT INTO user_profiles (user_id, name, dob, gender, address, pan_number, annual_income, category, full_profile_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        profile.user_id,
        profile.name || null,
        profile.dob || null,
        profile.gender || null,
        profile.address || null,
        profile.pan_number || null,
        profile.annual_income || null,
        profile.category || null,
        fullJson,
        new Date().toISOString(),
      ]
    );
  }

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

function getDistinctSectors() {
  return all(`SELECT DISTINCT sector FROM schemes WHERE is_active = 1 ORDER BY sector;`);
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
  upsertUserProfile,
  saveUserDocument,
  getUserDocuments,
  getDistinctSectors,
};
