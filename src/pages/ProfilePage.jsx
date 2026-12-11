import { useState, useRef, useEffect } from "react";
import { colors, styles, TN_DISTRICTS } from "../constants";
import {
  uploadDocumentForOCR,
  saveDocumentMetadata,
  createProfile,
  saveProfileUpdate,
} from "../api/profile-api";

function computeAgeFromDob(dobString) {
  if (!dobString) return "";
  const parts = dobString.split("-");
  if (parts.length !== 3) return "";
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return "";

  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() - month;
  if (m < 0 || (m === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 ? age : "";
}

function getIncomeBucket(annualIncome) {
  const income = Number(annualIncome);
  if (!Number.isFinite(income) || income < 0) return "";
  if (income <= 50000) return "0-50000";
  if (income <= 100000) return "50000-100000";
  if (income <= 250000) return "100000-250000";
  if (income <= 500000) return "250000-500000";
  return "500000+";
}

function hasVal(v) {
  if (v === undefined || v === null) return false;
  if (typeof v === "string") return v.trim().length > 0;
  return true;
}

function calculateLocalCompletion(profile) {
  const checks = [
    hasVal(profile.name),
    hasVal(profile.dob) || hasVal(profile.age),
    hasVal(profile.gender),
    hasVal(profile.mobile),
    hasVal(profile.marital),
    hasVal(profile.district),
    hasVal(profile.taluk),
    hasVal(profile.urban_rural),
    hasVal(profile.annual_income),
    hasVal(profile.familySize),
    hasVal(profile.education),
    hasVal(profile.education_status),
    hasVal(profile.employment_status),
    hasVal(profile.occupation),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

export default function ProfilePage({
  profile,
  setProfile,
  setPage,
  authUser,
  profileExists = false,
  profileCompletion = null,
  profileLoading = false,
  onProfileSaved,
}) {
  const [step, setStep] = useState(1);
  const totalSteps = 5;
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const fileInputRef = useRef(null);

  // Pre-fill name and mobile from authenticated session if not already present in profile
  useEffect(() => {
    if (!authUser) return;
    setProfile((prev) => {
      const next = { ...prev };
      let changed = false;
      if (!next.name && authUser.name && authUser.name !== "User") {
        next.name = authUser.name;
        changed = true;
      }
      if (!next.mobile && authUser.mobile) {
        next.mobile = authUser.mobile;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [authUser, setProfile]);

  const handleChange = (field, value) => {
    setErrorMsg("");
    setSuccessMsg("");
    setProfile((p) => {
      const updated = { ...p, [field]: value };

      if (field === "dob" && value) {
        const computedAge = computeAgeFromDob(value);
        if (computedAge !== "") {
          updated.age = computedAge;
          updated.senior_citizen = computedAge >= 60 ? "Yes" : "No";
        }
      }

      if (field === "age") {
        const numericAge = parseInt(value, 10);
        updated.senior_citizen = !isNaN(numericAge) && numericAge >= 60 ? "Yes" : "No";
      }

      if (field === "annual_income") {
        updated.income = getIncomeBucket(value);
      }

      if (field === "house_ownership") {
        updated.housing = value;
      }

      if (field === "education_status") {
        updated.currently_studying = value === "Studying" ? "Yes" : "No";
        updated.isStudent = value === "Studying" ? "Yes" : "No";
      }

      if (field === "marital") {
        if (value === "Widow" || value === "Widowed") {
          updated.widow_status = "Yes";
          updated.widow_widower = "Yes";
          updated.isWidow = "Yes";
        }
      }

      if (field === "widow_status") {
        updated.widow_widower = value;
        updated.isWidow = value;
      }

      if (field === "farmer_status") {
        updated.isFarmer = value;
      }

      if (field === "disability_status") {
        updated.disability = value === "Yes" ? "Physical Disability" : "None";
        if (value !== "Yes") {
          updated.disability_percentage = "";
        }
      }

      if (field === "community") {
        updated.category = value;
      }

      return updated;
    });
  };

  const handleConsentToggle = (checked) => {
    setErrorMsg("");
    setSuccessMsg("");
    setProfile((p) => {
      if (checked) {
        return {
          ...p,
          sensitive_category_consent: true,
          sensitive_category_consent_at: p.sensitive_category_consent_at || new Date().toISOString(),
        };
      }
      const cleared = { ...p, sensitive_category_consent: false, sensitive_category_consent_at: null };
      [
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
      ].forEach((k) => { delete cleared[k]; });
      return cleared;
    });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError("");

    try {
      const extractedData = await uploadDocumentForOCR(file);

      setProfile((p) => {
        const updated = { ...p };
        Object.keys(extractedData).forEach((key) => {
          if (extractedData[key] !== null && extractedData[key] !== undefined) {
            if (key === "marital_status") {
              updated.marital = extractedData[key] === "Widowed" ? "Widow" : extractedData[key];
            } else if (key === "highest_qualification") {
              updated.education = extractedData[key];
            } else if (key === "currently_studying") {
              updated.currently_studying = extractedData[key];
              updated.education_status = extractedData[key] === "Yes" ? "Studying" : "Completed";
              updated.isStudent = extractedData[key];
            } else if (key === "family_members_count") {
              updated.familySize = String(extractedData[key]);
            } else if (key === "annual_income") {
              updated.annual_income = String(extractedData[key]);
              updated.income = getIncomeBucket(extractedData[key]);
            } else if (key === "category") {
              updated.category = extractedData.category;
              updated.community = extractedData.category === "General" ? "OC" : extractedData.category;
            } else if (key === "disability") {
              updated.disability_status = extractedData[key];
              updated.disability = extractedData[key] === "Yes" ? "Physical Disability" : "None";
            } else if (key === "widow_widower") {
              updated.widow_status = extractedData[key];
              updated.widow_widower = extractedData[key];
              updated.isWidow = extractedData[key];
            } else if (key === "isFarmer") {
              updated.isFarmer = extractedData[key];
              updated.farmer_status = extractedData[key];
            } else {
              updated[key] = extractedData[key];
            }
          }
        });

        if (extractedData.dob) {
          const computedAge = computeAgeFromDob(extractedData.dob);
          if (computedAge !== "") {
            updated.age = computedAge;
            updated.senior_citizen = computedAge >= 60 ? "Yes" : "No";
          }
        }
        return updated;
      });

      await saveDocumentMetadata(null, file, extractedData);
      setSuccessMsg(`AI OCR 3.0 extracted fields from ${extractedData.document_type || "document"}.`);
    } catch (err) {
      console.error(err);
      setUploadError(err.message || "Failed to process document");
    } finally {
      setIsUploading(false);
    }
  };

  const validateEssentialProfile = () => {
    if (!hasVal(profile.name)) return "Please enter your full name (Step 1).";
    if (!hasVal(profile.dob) && !hasVal(profile.age)) return "Please enter your date of birth or age (Step 1).";
    if (!hasVal(profile.gender)) return "Please select your gender (Step 1).";
    if (!hasVal(profile.district)) return "Please select your district (Step 1).";
    if (!hasVal(profile.annual_income)) return "Please enter your annual family income (Step 2).";
    return null;
  };

  const persistProfile = async ({ redirectToDashboard = false } = {}) => {
    setErrorMsg("");
    setSuccessMsg("");

    const validationErr = validateEssentialProfile();
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    setIsSaving(true);
    try {
      let result;
      if (profileExists) {
        result = await saveProfileUpdate(profile);
      } else {
        try {
          result = await createProfile(profile);
        } catch (err) {
          // Prevent duplicate creation if a profile already exists on server
          if (err.status === 409) {
            result = await saveProfileUpdate(profile);
          } else {
            throw err;
          }
        }
      }

      if (onProfileSaved) {
        onProfileSaved(result);
      }

      if (!profileExists || redirectToDashboard) {
        setSuccessMsg("Profile saved to your account! Redirecting to your dashboard…");
        setTimeout(() => setPage("home"), 700);
      } else {
        setSuccessMsg(result.message || "Profile changes saved successfully.");
      }
    } catch (err) {
      console.error("Failed to save profile:", err);
      setErrorMsg(err.message || "Failed to save profile to database.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleNextStep = async () => {
    if (step < totalSteps) {
      setStep(step + 1);
      return;
    }
    await persistProfile({ redirectToDashboard: !profileExists });
  };

  const stepLabels = [
    "A. Personal Details",
    "B. Family & Income Details",
    "C. Education Details",
    "D. Employment Details",
    "E. Social & Special Category Details",
  ];

  const hasConsent = profile.sensitive_category_consent === true || profile.sensitive_category_consent === "Yes";
  const livePct = calculateLocalCompletion(profile);
  const displayPct = Math.max(livePct, profileCompletion?.percentage ?? 0);

  if (profileLoading) {
    return (
      <div style={styles.page}>
        <div style={{ ...styles.card, textAlign: "center", padding: "48px 24px" }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>⟳</div>
          <div style={{ fontWeight: 700, color: colors.indigo, marginBottom: 4 }}>Loading your profile…</div>
          <div style={{ fontSize: 13, color: colors.textSecondary }}>Retrieving saved details from SQLite</div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 8 }}>
        <div>
          <h2 style={{ ...styles.sectionTitle, marginBottom: 4 }}>
            {profileExists ? "Edit your profile" : "Create your profile"}
          </h2>
          <p style={{ color: colors.textSecondary, margin: 0, fontSize: 14 }}>
            Step {step} of {totalSteps} — {stepLabels[step - 1]}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{
            padding: "5px 12px",
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 700,
            background: livePct >= 80 ? colors.greenLight : colors.saffronLight,
            color: livePct >= 80 ? colors.green : colors.saffron,
          }}>
            Completion: {livePct}%
          </span>
          {profileExists && (
            <button
              type="button"
              onClick={() => setPage("home")}
              style={{
                background: colors.white,
                border: `1px solid ${colors.border}`,
                borderRadius: 8,
                padding: "6px 12px",
                fontSize: 12,
                fontWeight: 600,
                color: colors.indigo,
                cursor: "pointer",
              }}
            >
              ← Dashboard
            </button>
          )}
        </div>
      </div>

      {/* Step Pills */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, marginTop: 12 }}>
        {stepLabels.map((label, idx) => {
          const s = idx + 1;
          const active = step === s;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(s)}
              style={{
                padding: "6px 12px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                cursor: "pointer",
                border: `1px solid ${active ? colors.indigo : colors.border}`,
                background: active ? colors.indigo : colors.white,
                color: active ? "#fff" : colors.textSecondary,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div style={styles.progressBar}>
        <div style={styles.progressFill((step / totalSteps) * 100)} />
      </div>

      {/* Status Banners */}
      {errorMsg && (
        <div role="alert" style={{
          background: colors.dangerLight, border: `1px solid ${colors.danger}`,
          borderRadius: 8, padding: "10px 14px", fontSize: 13, color: colors.danger, marginBottom: 16,
        }}>
          ⚠️ {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" style={{
          background: colors.greenLight, border: `1px solid ${colors.green}`,
          borderRadius: 8, padding: "10px 14px", fontSize: 13, color: colors.green, marginBottom: 16,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8,
        }}>
          <span>✅ {successMsg}</span>
          {profileExists && (
            <button
              type="button"
              onClick={() => setPage("schemes")}
              style={{
                background: colors.green, color: "#fff", border: "none",
                borderRadius: 6, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer",
              }}
            >
              View Matched Schemes →
            </button>
          )}
        </div>
      )}

      {/* ── Step 1: A. Personal Details ── */}
      {step === 1 && (
        <>
          <div style={{ ...styles.card, marginBottom: 20, backgroundColor: "#f8fafc", border: `1px dashed ${colors.indigoMid}` }}>
            <h3 style={{ fontSize: 16, marginBottom: 10, color: colors.indigo, fontWeight: 700 }}>Auto-fill from Documents (AI OCR 3.0)</h3>
            <p style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 14 }}>
              Upload Aadhaar, PAN, Income Certificate, or Community Certificate to pre-fill your details automatically.
            </p>
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: "none" }}
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              style={{ ...styles.btnSecondary, width: "100%", justifyContent: "center", display: "flex", alignItems: "center", gap: 8, color: colors.indigo, border: `1px solid ${colors.indigoMid}`, background: colors.indigoLight, fontWeight: 700 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? "AI OCR 3.0 Reading..." : "📁 Upload Document (PDF/Image)"}
            </button>
            {uploadError && <p style={{ color: colors.danger, fontSize: 12, marginTop: 8, fontWeight: 500 }}>⚠️ {uploadError}</p>}
          </div>

          <div style={styles.card}>
            <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 6, marginBottom: 16, fontSize: 15 }}>
              A. Personal Details
            </h4>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Full Name *</label>
                <input
                  style={styles.input}
                  value={profile.name || ""}
                  onChange={(e) => handleChange("name", e.target.value)}
                  placeholder="e.g. Karthikeyan S"
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1.4fr 0.8fr", gap: 10 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Date of Birth *</label>
                  <input
                    style={styles.input}
                    type="date"
                    value={profile.dob ? profile.dob.slice(0, 10) : ""}
                    onChange={(e) => handleChange("dob", e.target.value)}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Age</label>
                  <input
                    style={styles.input}
                    type="number"
                    min={0}
                    max={120}
                    value={profile.age ?? ""}
                    onChange={(e) => handleChange("age", e.target.value)}
                    placeholder="e.g. 21"
                  />
                </div>
              </div>
            </div>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Gender *</label>
                <select style={styles.select} value={profile.gender || ""} onChange={(e) => handleChange("gender", e.target.value)}>
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Mobile Number</label>
                <input
                  style={styles.input}
                  type="tel"
                  value={profile.mobile || ""}
                  onChange={(e) => handleChange("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="e.g. 9876543210"
                  maxLength={10}
                />
              </div>
            </div>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Marital Status</label>
                <select style={styles.select} value={profile.marital || ""} onChange={(e) => handleChange("marital", e.target.value)}>
                  <option value="">Select</option>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Widow">Widow</option>
                  <option value="Divorced">Divorced</option>
                  <option value="Separated">Separated</option>
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>District *</label>
                <select style={styles.select} value={profile.district || ""} onChange={(e) => handleChange("district", e.target.value)}>
                  <option value="">Select district</option>
                  {TN_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Taluk</label>
                <input
                  style={styles.input}
                  value={profile.taluk || ""}
                  onChange={(e) => handleChange("taluk", e.target.value)}
                  placeholder="e.g. Tondiarpet"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Rural / Urban</label>
                <select style={styles.select} value={profile.urban_rural || ""} onChange={(e) => handleChange("urban_rural", e.target.value)}>
                  <option value="">Select</option>
                  <option value="Urban">Urban</option>
                  <option value="Rural">Rural</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 12 }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Village / City <span style={{ fontWeight: 400, color: colors.textMuted }}>(Optional)</span></label>
                <input style={styles.input} value={profile.village_city || ""} onChange={(e) => handleChange("village_city", e.target.value)} placeholder="e.g. Chennai" />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Pincode <span style={{ fontWeight: 400, color: colors.textMuted }}>(Optional)</span></label>
                <input style={styles.input} value={profile.pincode || ""} onChange={(e) => handleChange("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="600081" maxLength={6} />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Email <span style={{ fontWeight: 400, color: colors.textMuted }}>(Optional)</span></label>
                <input style={styles.input} type="email" value={profile.email || ""} onChange={(e) => handleChange("email", e.target.value)} placeholder="name@domain.com" />
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Step 2: B. Family and Income Details ── */}
      {step === 2 && (
        <div style={styles.card}>
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 6, marginBottom: 16, fontSize: 15 }}>
            B. Family and Income Details
          </h4>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Annual Family Income (₹) *</label>
              <input
                style={styles.input}
                type="number"
                min={0}
                value={profile.annual_income ?? ""}
                onChange={(e) => handleChange("annual_income", e.target.value)}
                placeholder="e.g. 150000"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Family Size (Members)</label>
              <input
                style={styles.input}
                type="number"
                min={1}
                max={30}
                value={profile.familySize || ""}
                onChange={(e) => handleChange("familySize", e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
          </div>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Father / Guardian Occupation</label>
              <input
                style={styles.input}
                value={profile.father_occupation || ""}
                onChange={(e) => handleChange("father_occupation", e.target.value)}
                placeholder="e.g. Private employee"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Mother Occupation</label>
              <input
                style={styles.input}
                value={profile.mother_occupation || ""}
                onChange={(e) => handleChange("mother_occupation", e.target.value)}
                placeholder="e.g. Homemaker"
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Ration Card Category</label>
              <select style={styles.select} value={profile.ration_card_type || ""} onChange={(e) => handleChange("ration_card_type", e.target.value)}>
                <option value="">Select</option>
                <option value="PHH">PHH (Priority Household)</option>
                <option value="AAY">AAY (Antyodaya Anna Yojana)</option>
                <option value="NPHH">NPHH (Non-Priority)</option>
                <option value="Other">Other</option>
                <option value="None">None</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>House Ownership</label>
              <select style={styles.select} value={profile.house_ownership || profile.housing || ""} onChange={(e) => handleChange("house_ownership", e.target.value)}>
                <option value="">Select</option>
                <option value="Own">Own</option>
                <option value="Rent">Rent</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Family Members with Disabilities</label>
              <select style={styles.select} value={profile.family_member_disability || "No"} onChange={(e) => handleChange("family_member_disability", e.target.value)}>
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3: C. Education Details ── */}
      {step === 3 && (
        <div style={styles.card}>
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 6, marginBottom: 16, fontSize: 15 }}>
            C. Education Details
          </h4>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Education Qualification</label>
              <select style={styles.select} value={profile.education || ""} onChange={(e) => handleChange("education", e.target.value)}>
                <option value="">Select</option>
                <option value="No formal education">No formal education</option>
                <option value="Primary (up to Class 5)">Primary (up to Class 5)</option>
                <option value="Middle School (up to Class 8)">Middle School (up to Class 8)</option>
                <option value="Secondary (up to Class 10)">10th / Secondary</option>
                <option value="Higher Secondary (Class 12)">12th / Higher Secondary</option>
                <option value="Diploma / ITI">Diploma / ITI</option>
                <option value="Graduate (UG)">UG (Graduate)</option>
                <option value="Post Graduate (PG)">PG (Post Graduate)</option>
                <option value="Doctorate / Professional">Doctorate / Professional</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Current Education Status</label>
              <select style={styles.select} value={profile.education_status || ""} onChange={(e) => handleChange("education_status", e.target.value)}>
                <option value="">Select</option>
                <option value="Studying">Studying</option>
                <option value="Completed">Completed</option>
                <option value="Not Studying">Not Studying</option>
              </select>
            </div>
          </div>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Course</label>
              <input
                style={styles.input}
                value={profile.course || ""}
                onChange={(e) => handleChange("course", e.target.value)}
                placeholder="e.g. B.E. Computer Science"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Institution Type</label>
              <select style={styles.select} value={profile.institution_type || ""} onChange={(e) => handleChange("institution_type", e.target.value)}>
                <option value="">Select</option>
                <option value="Government">Government</option>
                <option value="Private">Private</option>
                <option value="Government-Aided">Government-Aided</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: 14 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>College Year</label>
              <select style={styles.select} value={profile.college_year || ""} onChange={(e) => handleChange("college_year", e.target.value)}>
                <option value="">Select</option>
                <option value="1st year">1st year</option>
                <option value="2nd year">2nd year</option>
                <option value="3rd year">3rd year</option>
                <option value="Final year">Final year</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Scholarship Already Received</label>
              <select style={styles.select} value={profile.scholarship_received || "No"} onChange={(e) => handleChange("scholarship_received", e.target.value)}>
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Institution Name <span style={{ fontWeight: 400, color: colors.textMuted }}>(Optional)</span></label>
              <input
                style={styles.input}
                value={profile.school_college_name || ""}
                onChange={(e) => handleChange("school_college_name", e.target.value)}
                placeholder="School / College name"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Step 4: D. Employment Details ── */}
      {step === 4 && (
        <div style={styles.card}>
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 6, marginBottom: 16, fontSize: 15 }}>
            D. Employment Details
          </h4>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Employment Status</label>
              <select style={styles.select} value={profile.employment_status || ""} onChange={(e) => handleChange("employment_status", e.target.value)}>
                <option value="">Select</option>
                <option value="Employed">Employed</option>
                <option value="Unemployed">Unemployed</option>
                <option value="Self-Employed">Self-Employed</option>
                <option value="Student">Student</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Occupation</label>
              <select style={styles.select} value={profile.occupation || ""} onChange={(e) => handleChange("occupation", e.target.value)}>
                <option value="">Select</option>
                <option value="Student">Student</option>
                <option value="Farmer">Farmer</option>
                <option value="Worker">Worker</option>
                <option value="Agricultural Labourer">Agricultural Labourer</option>
                <option value="Salaried Employee">Salaried Employee</option>
                <option value="Self-employed">Self-employed</option>
                <option value="Daily Wage Worker">Daily Wage Worker</option>
                <option value="Artisan / Weaver">Artisan / Weaver</option>
                <option value="Fisherman">Fisherman</option>
                <option value="Street Vendor">Street Vendor</option>
                <option value="Unemployed">Unemployed</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Monthly Income (₹)</label>
              <input
                style={styles.input}
                type="number"
                min={0}
                value={profile.monthly_income || ""}
                onChange={(e) => handleChange("monthly_income", e.target.value)}
                placeholder="e.g. 15000"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Employment Type</label>
              <select style={styles.select} value={profile.employment_type || ""} onChange={(e) => handleChange("employment_type", e.target.value)}>
                <option value="">Select</option>
                <option value="Government">Government</option>
                <option value="Private">Private</option>
                <option value="Self-employed">Self-employed</option>
                <option value="Unorganised">Unorganised</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Business Ownership</label>
              <select style={styles.select} value={profile.business_ownership || "No"} onChange={(e) => handleChange("business_ownership", e.target.value)}>
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 5: E. Social and Special Category Details ── */}
      {step === 5 && (
        <div style={styles.card}>
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 6, marginBottom: 14, fontSize: 15 }}>
            E. Social and Special Category Details
          </h4>

          <div style={{
            background: colors.indigoLight,
            border: `1px solid ${colors.indigoMid}`,
            borderRadius: 10,
            padding: "14px 16px",
            marginBottom: 20,
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: colors.indigo, marginBottom: 6 }}>
              Privacy &amp; Consent Notice
            </div>
            <p style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 1.5, margin: "0 0 10px 0" }}>
              Sensitive category details are <strong>optional</strong> and collected only when needed to evaluate eligibility for targeted Tamil Nadu welfare schemes. Your profile is protected by authenticated access control and is only accessible to your signed-in account.
            </p>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, fontWeight: 600, color: colors.indigo }}>
              <input
                type="checkbox"
                checked={hasConsent}
                onChange={(e) => handleConsentToggle(e.target.checked)}
              />
              I consent to providing optional social &amp; special category details for scheme eligibility matching.
            </label>
          </div>

          {!hasConsent ? (
            <p style={{ fontSize: 13, color: colors.textMuted, textAlign: "center", padding: "12px 0" }}>
              Consent not enabled — sensitive category fields will not be collected or saved. You can still save your profile below.
            </p>
          ) : (
            <>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Community Category</label>
                  <select style={styles.select} value={profile.community || ""} onChange={(e) => handleChange("community", e.target.value)}>
                    <option value="">Prefer not to say / Select</option>
                    <option value="OC">OC</option>
                    <option value="BC">BC</option>
                    <option value="BCM">BCM</option>
                    <option value="MBC">MBC</option>
                    <option value="DNC">DNC</option>
                    <option value="SC">SC</option>
                    <option value="SCA">SCA</option>
                    <option value="ST">ST</option>
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Disability Status</label>
                    <select
                      style={styles.select}
                      value={profile.disability_status || (profile.disability && profile.disability !== "None" ? "Yes" : "No")}
                      onChange={(e) => handleChange("disability_status", e.target.value)}
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Disability %</label>
                    <input
                      style={styles.input}
                      type="number"
                      min={0}
                      max={100}
                      value={profile.disability_percentage || ""}
                      onChange={(e) => handleChange("disability_percentage", e.target.value)}
                      placeholder="40"
                      disabled={(profile.disability_status || (profile.disability && profile.disability !== "None" ? "Yes" : "No")) !== "Yes"}
                    />
                  </div>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Ex-serviceman Family</label>
                  <select style={styles.select} value={profile.ex_serviceman_family || "No"} onChange={(e) => handleChange("ex_serviceman_family", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Widow Status</label>
                  <select style={styles.select} value={profile.widow_status || profile.widow_widower || "No"} onChange={(e) => handleChange("widow_status", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Destitute / Orphan Status</label>
                  <select style={styles.select} value={profile.destitute_orphan || "No"} onChange={(e) => handleChange("destitute_orphan", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Transgender Status</label>
                  <select style={styles.select} value={profile.transgender_status || "No"} onChange={(e) => handleChange("transgender_status", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Farmer Status</label>
                  <select style={styles.select} value={profile.farmer_status || profile.isFarmer || "No"} onChange={(e) => handleChange("farmer_status", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Unorganised Worker Registration</label>
                  <select style={styles.select} value={profile.unorganised_worker || "No"} onChange={(e) => handleChange("unorganised_worker", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Navigation & Save Buttons */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
        <button
          type="button"
          style={{ ...styles.btnSecondary, background: colors.white, color: colors.textSecondary, border: `1px solid ${colors.border}` }}
          onClick={() => (step > 1 ? setStep(step - 1) : null)}
          disabled={step === 1 || isSaving}
        >
          ← Back
        </button>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {profileExists && step < totalSteps && (
            <button
              type="button"
              style={{
                ...styles.btnSecondary,
                background: colors.greenLight,
                color: colors.green,
                border: `1px solid ${colors.green}`,
              }}
              onClick={() => persistProfile({ redirectToDashboard: false })}
              disabled={isSaving}
            >
              {isSaving ? "Saving…" : "Save Changes"}
            </button>
          )}
          <button
            type="button"
            style={{ ...styles.btnPrimary, opacity: isSaving ? 0.7 : 1 }}
            onClick={handleNextStep}
            disabled={isSaving}
          >
            {step < totalSteps
              ? "Continue →"
              : isSaving
                ? "Saving Profile…"
                : profileExists
                  ? "Save Profile Changes"
                  : "Save Profile & Go to Dashboard →"}
          </button>
        </div>
      </div>

      {displayPct > 0 && (
        <div style={{ marginTop: 14, fontSize: 12, color: colors.textMuted, textAlign: "right" }}>
          Profile linked to {authUser?.phone || profile.mobile || "your verified mobile number"} · {displayPct}% complete
        </div>
      )}
    </div>
  );
}
