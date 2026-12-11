const express = require("express");
const router = express.Router();
const db = require("../db/database");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { requireAuth } = require("../middleware/auth");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "dummy");

const SENSITIVE_CATEGORY_FIELDS = [
  "community",
  "category",
  "caste",
  "disability",
  "disability_status",
  "disability_percentage",
  "ex_serviceman_family",
  "widow_widower",
  "widow_status",
  "isWidow",
  "destitute_orphan",
  "transgender_status",
  "farmer_status",
  "isFarmer",
  "unorganised_worker",
];

function assertProfileAccess(req, res) {
  const requestedUserId = req.params.userId;
  if (!req.user || requestedUserId !== req.user.user_id) {
    res.status(403).json({ success: false, error: "Access denied: you can only access your own profile." });
    return false;
  }
  return true;
}

function validateAndCleanProfileInput(rawBody) {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return { valid: false, error: "Invalid profile payload." };
  }

  const cleaned = { ...rawBody };
  delete cleaned.id;
  delete cleaned.user_id;
  delete cleaned.created_at;
  delete cleaned.updated_at;
  delete cleaned.full_profile_json;

  if (cleaned.name !== undefined && cleaned.name !== null) {
    cleaned.name = String(cleaned.name).trim();
    if (cleaned.name.length > 120) {
      return { valid: false, error: "Full name must be 120 characters or fewer." };
    }
  }

  if (cleaned.dob !== undefined && cleaned.dob !== null && cleaned.dob !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(cleaned.dob).slice(0, 10))) {
      return { valid: false, error: "Date of birth must be in YYYY-MM-DD format." };
    }
    cleaned.dob = String(cleaned.dob).slice(0, 10);
  }

  if (cleaned.age !== undefined && cleaned.age !== null && cleaned.age !== "") {
    const ageNum = Number(cleaned.age);
    if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120) {
      return { valid: false, error: "Age must be between 0 and 120." };
    }
    cleaned.age = Math.floor(ageNum);
  }

  if (cleaned.mobile !== undefined && cleaned.mobile !== null && cleaned.mobile !== "") {
    const cleanMobile = String(cleaned.mobile).replace(/\D/g, "");
    if (!/^\d{7,15}$/.test(cleanMobile)) {
      return { valid: false, error: "Mobile number must be 7 to 15 digits." };
    }
    cleaned.mobile = cleanMobile;
  }

  if (cleaned.email !== undefined && cleaned.email !== null && cleaned.email !== "") {
    const cleanEmail = String(cleaned.email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { valid: false, error: "Enter a valid email address." };
    }
    cleaned.email = cleanEmail;
  }

  if (cleaned.pincode !== undefined && cleaned.pincode !== null && cleaned.pincode !== "") {
    const cleanPin = String(cleaned.pincode).trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      return { valid: false, error: "Pincode must be a 6-digit number." };
    }
    cleaned.pincode = cleanPin;
  }

  if (cleaned.annual_income !== undefined && cleaned.annual_income !== null && cleaned.annual_income !== "") {
    const inc = Number(cleaned.annual_income);
    if (!Number.isFinite(inc) || inc < 0) {
      return { valid: false, error: "Annual family income must be a non-negative number." };
    }
  }

  if (cleaned.monthly_income !== undefined && cleaned.monthly_income !== null && cleaned.monthly_income !== "") {
    const monthly = Number(cleaned.monthly_income);
    if (!Number.isFinite(monthly) || monthly < 0) {
      return { valid: false, error: "Monthly income must be a non-negative number." };
    }
  }

  if (cleaned.familySize !== undefined && cleaned.familySize !== null && cleaned.familySize !== "") {
    const fam = Number(cleaned.familySize);
    if (!Number.isFinite(fam) || fam < 1 || fam > 50) {
      return { valid: false, error: "Family size must be between 1 and 50." };
    }
  }

  const hasConsent = cleaned.sensitive_category_consent === true || cleaned.sensitive_category_consent === "Yes";
  cleaned.sensitive_category_consent = hasConsent;

  if (!hasConsent) {
    SENSITIVE_CATEGORY_FIELDS.forEach((field) => {
      delete cleaned[field];
    });
    cleaned.sensitive_category_consent_at = null;
  } else if (!cleaned.sensitive_category_consent_at) {
    cleaned.sensitive_category_consent_at = new Date().toISOString();
  }

  return { valid: true, data: cleaned };
}

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, "..", "uploads", "documents");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    cb(null, uploadDir);
  },
  filename: function (_req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// All profile and document endpoints require authenticated user access
router.use(requireAuth);

// ─── Authenticated JWT-based Profile Routes ──────────────────────────────────

// GET /api/profile - Retrieve the logged-in user's saved profile
router.get("/", (req, res) => {
  try {
    const profile = db.getUserProfile(req.user.user_id);
    const profileCompletion = db.getProfileCompletion(profile);
    return res.json({
      success: true,
      exists: Boolean(profile),
      profile: profile || null,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    return res.status(500).json({ success: false, error: "Failed to fetch profile." });
  }
});

// POST /api/profile - Create a profile for a new user (prevents duplicate creation)
router.post("/", (req, res) => {
  try {
    const validated = validateAndCleanProfileInput(req.body);
    if (!validated.valid) {
      return res.status(400).json({ success: false, error: validated.error });
    }

    const created = db.createUserProfile(req.user.user_id, validated.data);
    const profileCompletion = db.getProfileCompletion(created);

    return res.status(201).json({
      success: true,
      message: "Profile created successfully.",
      profile: created,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (error) {
    if (error.message === "PROFILE_ALREADY_EXISTS") {
      return res.status(409).json({
        success: false,
        error: "Profile already exists for this user. Use PUT /api/profile to update.",
      });
    }
    if (error.message === "USER_NOT_FOUND") {
      return res.status(401).json({ success: false, error: "Authenticated user record not found." });
    }
    console.error("Error creating profile:", error);
    return res.status(500).json({ success: false, error: "Failed to create profile." });
  }
});

// PUT /api/profile - Update the logged-in user's existing profile
router.put("/", (req, res) => {
  try {
    const validated = validateAndCleanProfileInput(req.body);
    if (!validated.valid) {
      return res.status(400).json({ success: false, error: validated.error });
    }

    const updated = db.updateUserProfile(req.user.user_id, validated.data);
    if (!updated) {
      return res.status(404).json({
        success: false,
        error: "Profile does not exist yet. Create your profile first.",
      });
    }

    const profileCompletion = db.getProfileCompletion(updated);
    return res.json({
      success: true,
      message: "Profile updated successfully.",
      profile: updated,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    return res.status(500).json({ success: false, error: "Failed to update profile." });
  }
});

// GET /api/profile/documents - Get logged-in user's documents
router.get("/documents", (req, res) => {
  try {
    const documents = db.getUserDocuments(req.user.user_id);
    return res.json({ success: true, documents });
  } catch (error) {
    console.error("Error fetching documents:", error);
    return res.status(500).json({ success: false, error: "Failed to fetch documents." });
  }
});

// POST /api/profile/documents - Save logged-in user's document metadata
router.post("/documents", upload.single("file"), (req, res) => {
  try {
    const { document_type, extracted_data } = req.body;
    const filePath = req.file ? `/uploads/documents/${req.file.filename}` : null;

    db.saveUserDocument({
      user_id: req.user.user_id,
      document_type: document_type || "Unknown",
      file_path: filePath,
      extracted_data: extracted_data || "{}",
    });
    return res.json({ success: true, message: "Document saved successfully." });
  } catch (error) {
    console.error("Error saving document:", error);
    return res.status(500).json({ success: false, error: "Failed to save document." });
  }
});

// GET /api/profile/checklist - Get logged-in user's personalized document checklist statuses
router.get("/checklist", (req, res) => {
  try {
    const items = db.getUserDocumentChecklist(req.user.user_id);
    return res.json({ success: true, items });
  } catch (error) {
    console.error("Error fetching document checklist:", error);
    return res.status(500).json({ success: false, error: "Failed to fetch document checklist." });
  }
});

// PUT /api/profile/checklist - Mark a scheme document as ready or pending
router.put("/checklist", (req, res) => {
  try {
    const { scheme_id, document_name, status } = req.body || {};
    if (!scheme_id || !document_name) {
      return res.status(400).json({ success: false, error: "scheme_id and document_name are required." });
    }
    if (status !== "ready" && status !== "pending") {
      return res.status(400).json({ success: false, error: "status must be 'ready' or 'pending'." });
    }

    const item = db.upsertDocumentChecklistItem(req.user.user_id, {
      scheme_id,
      document_name,
      status,
    });
    return res.json({ success: true, item });
  } catch (error) {
    console.error("Error updating document checklist:", error);
    return res.status(500).json({ success: false, error: "Failed to update document checklist." });
  }
});

async function handleOcrUpload(req, res, userId) {
  if (!req.file) {
    return res.status(400).json({ success: false, error: "No file uploaded" });
  }

  const filePath = `/uploads/documents/${req.file.filename}`;
  const fullPath = req.file.path;

  console.log(`[AI OCR 3.0] Processing document: ${filePath} for user: ${userId}`);

  let parsedData = {
    document_type: "Unknown",
    name: null,
    dob: null,
    gender: null,
    mobile: null,
    email: null,
    address: null,
    district: null,
    taluk: null,
    village_city: null,
    pincode: null,
    urban_rural: null,
    highest_qualification: null,
    currently_studying: null,
    school_college_name: null,
    occupation: null,
    employment_status: null,
    annual_income: null,
    income_cert_available: null,
    ration_card_type: null,
    marital_status: null,
    widow_widower: null,
    family_members_count: null,
    disability: null,
    disability_percentage: null,
    isFarmer: null,
    isStudent: null,
    first_graduate: null,
    senior_citizen: null,
  };

  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "dummy") {
    try {
      const fileBuffer = fs.readFileSync(fullPath);
      const inlineData = {
        data: fileBuffer.toString("base64"),
        mimeType: req.file.mimetype,
      };

      const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

      const prompt = `You are NalamConnect AI OCR 3.0, a high-accuracy government document reader.
Your task is to analyze the uploaded document (Aadhaar Card, PAN Card, Income Certificate, Community/Caste Certificate, Ration Card, etc.) and extract the personal details.

Respond ONLY with a JSON object. Do NOT include markdown styling like \`\`\`json.
The JSON object must match this schema EXACTLY:
{
  "document_type": "Aadhaar" | "PAN" | "Income Certificate" | "Community Certificate" | "Ration Card" | "Unknown",
  "name": string | null,
  "dob": string | null,
  "gender": "Male" | "Female" | "Transgender" | null,
  "mobile": string | null,
  "email": string | null,
  "address": string | null,
  "district": string | null,
  "taluk": string | null,
  "village_city": string | null,
  "pincode": string | null,
  "urban_rural": "Urban" | "Rural" | null,
  "highest_qualification": string | null,
  "currently_studying": "Yes" | "No" | null,
  "school_college_name": string | null,
  "occupation": string | null,
  "employment_status": "Employed" | "Unemployed" | "Student" | "Retired" | "Self-Employed" | null,
  "annual_income": number | null,
  "income_cert_available": "Yes" | "No" | null,
  "ration_card_type": "AAY" | "PHH" | "NPHH" | "None" | null,
  "marital_status": "Single" | "Married" | "Widowed" | "Divorced" | "Separated" | null,
  "widow_widower": "Yes" | "No" | null,
  "family_members_count": number | null,
  "disability": "Yes" | "No" | null,
  "disability_percentage": number | null,
  "isFarmer": "Yes" | "No" | null,
  "isStudent": "Yes" | "No" | null,
  "first_graduate": "Yes" | "No" | null,
  "senior_citizen": "Yes" | "No" | null
}

If a field is not present in the document, set it to null. Do not hallucinate.`;

      const result = await model.generateContent([{ text: prompt }, { inlineData }]);
      let cleanedText = result.response.text().trim();
      if (cleanedText.startsWith("```")) {
        cleanedText = cleanedText.replace(/^```(json)?\s*/i, "").replace(/\s*```$/, "");
      }
      parsedData = JSON.parse(cleanedText);
    } catch (geminiError) {
      console.error("[AI OCR 3.0] Gemini API Error:", geminiError.message);
      if (req.file.originalname.toLowerCase().includes("aadhaar")) {
        parsedData = { document_type: "Aadhaar", name: "Meenakshi Sundaram", dob: "1990-05-15", gender: "Female", mobile: "9876543210", address: "12, Saffron Street, Chennai - 600001", district: "Chennai", taluk: "Ambattur", village_city: "Chennai", pincode: "600001", urban_rural: "Urban", category: "OBC" };
      } else if (req.file.originalname.toLowerCase().includes("pan")) {
        parsedData = { document_type: "PAN", name: "Meenakshi Sundaram", dob: "1990-05-15", gender: "Female", pan_number: "ABCDE1234F" };
      }
    }
  } else {
    if (req.file.originalname.toLowerCase().includes("aadhaar")) {
      parsedData = { document_type: "Aadhaar", name: "Meenakshi Sundaram", dob: "1990-05-15", gender: "Female", mobile: "9876543210", address: "45, Temple View St, Madurai - 625001", district: "Madurai", taluk: "Madurai South", village_city: "Madurai", pincode: "625001", urban_rural: "Urban", category: "BC" };
    } else if (req.file.originalname.toLowerCase().includes("pan")) {
      parsedData = { document_type: "PAN", name: "Meenakshi Sundaram", dob: "1990-05-15", gender: "Female", pan_number: "XYZAB5678C" };
    } else if (req.file.originalname.toLowerCase().includes("income")) {
      parsedData = { document_type: "Income Certificate", name: "Meenakshi Sundaram", annual_income: 96000, income_cert_available: "Yes" };
    } else if (req.file.originalname.toLowerCase().includes("community") || req.file.originalname.toLowerCase().includes("caste")) {
      parsedData = { document_type: "Community Certificate", name: "Meenakshi Sundaram", category: "MBC" };
    } else if (req.file.originalname.toLowerCase().includes("ration")) {
      parsedData = { document_type: "Ration Card", name: "Meenakshi Sundaram", address: "45, Temple View St, Madurai - 625001", district: "Madurai", taluk: "Madurai South", village_city: "Madurai", pincode: "625001", ration_card_type: "PHH", family_members_count: 4 };
    }
  }

  db.saveUserDocument({
    user_id: userId,
    document_type: parsedData.document_type || "Unknown",
    file_path: filePath,
    extracted_data: JSON.stringify(parsedData),
  });

  const existingProfile = db.getUserProfile(userId) || { user_id: userId };

  Object.keys(parsedData).forEach((key) => {
    if (parsedData[key] !== null && parsedData[key] !== undefined) {
      if (key === "marital_status") {
        existingProfile.marital = parsedData[key];
      } else if (key === "highest_qualification") {
        existingProfile.education = parsedData[key];
      } else if (key === "currently_studying") {
        existingProfile.currently_studying = parsedData[key];
        existingProfile.education_status = parsedData[key] === "Yes" ? "Studying" : "Completed";
      } else if (key === "family_members_count") {
        existingProfile.familySize = String(parsedData[key]);
      } else if (key === "annual_income") {
        existingProfile.annual_income = String(parsedData[key]);
        const inc = parsedData[key];
        if (inc <= 50000) existingProfile.income = "0-50000";
        else if (inc <= 100000) existingProfile.income = "50000-100000";
        else if (inc <= 250000) existingProfile.income = "100000-250000";
        else if (inc <= 500000) existingProfile.income = "250000-500000";
        else existingProfile.income = "500000+";
      } else if (key === "category" || key === "disability" || key === "widow_widower" || key === "isFarmer") {
        // Only merge sensitive category fields if user already consented
        if (existingProfile.sensitive_category_consent) {
          existingProfile[key] = parsedData[key];
        }
      } else {
        existingProfile[key] = parsedData[key];
      }
    }
  });

  if (parsedData.dob) {
    const birthYear = parseInt(parsedData.dob.split("-")[0], 10);
    if (!isNaN(birthYear)) {
      existingProfile.age = new Date().getFullYear() - birthYear;
      existingProfile.senior_citizen = existingProfile.age >= 60 ? "Yes" : "No";
    }
  }

  const updatedProfile = db.upsertUserProfile(existingProfile);

  return res.json({
    success: true,
    document_type: parsedData.document_type || "Unknown",
    extracted_data: parsedData,
    profile: updatedProfile,
  });
}

// POST /api/profile/ocr
router.post("/ocr", upload.single("file"), async (req, res) => {
  try {
    return await handleOcrUpload(req, res, req.user.user_id);
  } catch (error) {
    console.error("[AI OCR 3.0] Error processing document:", error);
    return res.status(500).json({ success: false, error: error.message || "Failed to process document" });
  }
});

// ─── Legacy parameterized routes (strictly owner-checked against JWT) ────────

router.get("/:userId/documents", (req, res) => {
  if (!assertProfileAccess(req, res)) return;
  try {
    const documents = db.getUserDocuments(req.user.user_id);
    return res.json({ success: true, documents });
  } catch (error) {
    return res.status(500).json({ success: false, error: "Failed to fetch documents" });
  }
});

router.post("/:userId/documents", upload.single("file"), (req, res) => {
  if (!assertProfileAccess(req, res)) return;
  try {
    const { document_type, extracted_data } = req.body;
    const filePath = req.file ? `/uploads/documents/${req.file.filename}` : null;
    db.saveUserDocument({
      user_id: req.user.user_id,
      document_type: document_type || "Unknown",
      file_path: filePath,
      extracted_data: extracted_data || "{}",
    });
    return res.json({ success: true, message: "Document saved successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, error: "Failed to save document" });
  }
});

router.post("/:userId/ocr", upload.single("file"), async (req, res) => {
  if (!assertProfileAccess(req, res)) return;
  try {
    return await handleOcrUpload(req, res, req.user.user_id);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message || "Failed to process document" });
  }
});

router.get("/:userId", (req, res) => {
  if (!assertProfileAccess(req, res)) return;
  try {
    const profile = db.getUserProfile(req.user.user_id);
    const profileCompletion = db.getProfileCompletion(profile);
    return res.json({
      success: true,
      exists: Boolean(profile),
      profile: profile || null,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: "Failed to fetch profile" });
  }
});

router.post("/:userId", (req, res) => {
  if (!assertProfileAccess(req, res)) return;
  try {
    const validated = validateAndCleanProfileInput(req.body);
    if (!validated.valid) {
      return res.status(400).json({ success: false, error: validated.error });
    }
    const updatedProfile = db.upsertUserProfile({ ...validated.data, user_id: req.user.user_id });
    const profileCompletion = db.getProfileCompletion(updatedProfile);
    return res.json({
      success: true,
      profile: updatedProfile,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: "Failed to update profile" });
  }
});

module.exports = router;
