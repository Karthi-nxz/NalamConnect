const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const db = require("../db/database");

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, "../uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// GET /api/applications/gov-sandbox - Fetch all applications on the gov portal side
// ⚠️ Must be defined BEFORE /:id routes to prevent 'gov-sandbox' matching as an ID
router.get("/gov-sandbox", (req, res) => {
  try {
    const list = db.getGovApplications();
    res.json({ success: true, data: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/applications/gov-sandbox - Create or update a sandbox gov application record
router.post("/gov-sandbox", (req, res) => {
  try {
    const { application_number, scheme_name, status, remarks } = req.body;
    if (!application_number || !scheme_name || !status) {
      return res.status(400).json({ success: false, error: "Missing required fields" });
    }
    db.upsertGovApplication(application_number, scheme_name, status, remarks);
    res.json({ success: true, message: "Government application sandbox updated successfully" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/applications - Get all trackers
router.get("/", (req, res) => {
  try {
    const apps = db.getApplications();
    const result = apps.map((app) => {
      const files = db.getApplicationFiles(app.application_id);
      return {
        ...app,
        files: files || [],
      };
    });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/applications - Create a new tracker
router.post("/", (req, res) => {
  try {
    const { scheme_name, application_number, submission_date, status, remarks } = req.body;
    if (!scheme_name || !application_number || !submission_date) {
      return res.status(400).json({ success: false, error: "Missing required fields" });
    }

    const app = {
      application_id: uuidv4(),
      scheme_name,
      application_number,
      submission_date,
      status: status || "Applied",
      remarks: remarks || "",
    };

    db.createApplication(app);
    res.status(201).json({ success: true, data: app });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/applications/:id - Update status/details
router.put("/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks, submission_date, application_number } = req.body;

    const existing = db.getApplicationById(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Application tracker not found" });
    }

    const updatedStatus = status !== undefined ? status : existing.status;
    const updatedRemarks = remarks !== undefined ? remarks : existing.remarks;
    const updatedDate = submission_date !== undefined ? submission_date : existing.submission_date;
    const updatedNum = application_number !== undefined ? application_number : existing.application_number;

    db.updateApplication(id, updatedStatus, updatedRemarks, updatedDate, updatedNum);
    
    res.json({
      success: true,
      data: {
        application_id: id,
        status: updatedStatus,
        remarks: updatedRemarks,
        submission_date: updatedDate,
        application_number: updatedNum,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/applications/:id - Delete a tracker
router.delete("/:id", (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.getApplicationById(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Application tracker not found" });
    }

    // Delete associated files from disk first
    const files = db.getApplicationFiles(id);
    for (const f of files) {
      const fullPath = path.join(__dirname, "..", f.file_path);
      if (fs.existsSync(fullPath)) {
        try { fs.unlinkSync(fullPath); } catch (e) { console.error("Error deleting file:", e); }
      }
    }

    db.deleteApplication(id);
    res.json({ success: true, message: "Application deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/applications/:id/upload - Upload verification document/receipt (Base64)
router.post("/:id/upload", (req, res) => {
  try {
    const { id } = req.params;
    const { fileName, fileData } = req.body;

    if (!fileName || !fileData) {
      return res.status(400).json({ success: false, error: "Missing file details" });
    }

    const existing = db.getApplicationById(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Application tracker not found" });
    }

    // Parse base64 data: "data:application/pdf;base64,..."
    const matches = fileData.match(/^data:(.+);base64,(.+)$/);
    let base64Content = fileData;
    if (matches && matches.length === 3) {
      base64Content = matches[2];
    }

    const buffer = Buffer.from(base64Content, "base64");
    const safeFileName = uuidv4() + "-" + fileName.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const savePath = path.join(UPLOADS_DIR, safeFileName);

    // Save binary data
    fs.writeFileSync(savePath, buffer);

    const relativePath = `uploads/${safeFileName}`;
    const fileId = uuidv4();

    db.addApplicationFile(fileId, id, fileName, relativePath);

    res.status(201).json({
      success: true,
      data: {
        file_id: fileId,
        file_name: fileName,
        file_path: relativePath,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/applications/:id/sync - Sync application status with government website
router.post("/:id/sync", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.getApplicationById(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Application tracker not found" });
    }

    const fetch = require("node-fetch");
    const schemeName = existing.scheme_name;
    const appNumber = existing.application_number;

    const isKisan = schemeName.toLowerCase().includes("kisan") || schemeName.toLowerCase().includes("pmk");
    const isScholarship = schemeName.toLowerCase().includes("scholarship") || schemeName.toLowerCase().includes("nsp");

    let targetUrl = "https://www.myscheme.gov.in";
    if (isKisan) {
      targetUrl = "https://pmkisan.gov.in";
    } else if (isScholarship) {
      targetUrl = "https://scholarships.gov.in/All-Scholarships";
    }

    console.log(`[GovTracker] Connecting to gov portal: ${targetUrl} for ID: ${appNumber}`);
    
    let portalStatus = "online";
    try {
      const response = await fetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        },
        timeout: 8000
      });
      console.log(`[GovTracker] ${schemeName} responded with status code ${response.status}`);
    } catch (e) {
      console.error(`[GovTracker] Could not reach ${targetUrl}: ${e.message}`);
      portalStatus = "offline";
    }

    // Dynamic database check from government sandbox database
    let govApp = db.getGovApplicationByNumber(appNumber);
    if (!govApp) {
      // Create a default record on the gov portal side for sandbox purposes
      db.upsertGovApplication(appNumber, schemeName, "Under Review", "Registered automatically via Nalam Connect");
      govApp = db.getGovApplicationByNumber(appNumber);
    }

    const newStatus = govApp.status;
    // Append gov status notes to remarks if present
    let finalRemarks = existing.remarks || "";
    const syncedNoteHeader = "\n[Synced Note from Gov Portal]";
    if (govApp.remarks && !finalRemarks.includes(govApp.remarks)) {
      // Strip any previous synced note to avoid duplicate logs
      if (finalRemarks.includes(syncedNoteHeader)) {
        finalRemarks = finalRemarks.split(syncedNoteHeader)[0];
      }
      finalRemarks += `${syncedNoteHeader}: ${govApp.remarks}`;
    }

    db.updateApplication(id, newStatus, finalRemarks, existing.submission_date, appNumber);

    res.json({
      success: true,
      portalStatus,
      status: newStatus,
      message: `Status synced successfully with ${isKisan ? "PM Kisan Portal" : isScholarship ? "National Scholarship Portal" : "government portal"}.`,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
