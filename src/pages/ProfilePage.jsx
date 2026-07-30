import { useState, useRef, useEffect } from "react";
import { colors, styles, TN_DISTRICTS } from "../constants";
import { uploadDocumentForOCR, saveDocumentMetadata, updateProfile } from "../api/profile-api";

export default function ProfilePage({ profile, setProfile, setPage }) {
  const [step, setStep] = useState(1);
  const totalSteps = 3;
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  const handleChange = (field, value) => {
    setProfile((p) => {
      const updated = { ...p, [field]: value };
      
      // Auto-calculate senior citizen status on DOB change
      if (field === "dob" && value) {
        const birthYear = parseInt(value.split("-")[0]);
        if (!isNaN(birthYear)) {
          updated.age = new Date().getFullYear() - birthYear;
          if (updated.age >= 60) {
            updated.senior_citizen = "Yes";
          } else {
            updated.senior_citizen = "No";
          }
        }
      }
      return updated;
    });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError("");

    try {
      const extractedData = await uploadDocumentForOCR(file);

      // Merge all extracted fields into profile state
      setProfile((p) => {
        const updated = { ...p };
        Object.keys(extractedData).forEach((key) => {
          if (extractedData[key] !== null && extractedData[key] !== undefined) {
            if (key === "marital_status") {
              updated.marital = extractedData[key];
            } else if (key === "highest_qualification") {
              updated.education = extractedData[key];
            } else if (key === "family_members_count") {
              updated.familySize = String(extractedData[key]);
            } else if (key === "annual_income") {
              updated.annual_income = String(extractedData[key]);
              const income = extractedData.annual_income;
              if (income <= 50000) updated.income = "0-50000";
              else if (income <= 100000) updated.income = "50000-100000";
              else if (income <= 250000) updated.income = "100000-250000";
              else if (income <= 500000) updated.income = "250000-500000";
              else updated.income = "500000+";
            } else if (key === "category") {
              updated.category = extractedData.category;
              if (extractedData.category === "General") updated.community = "General / Forward Caste";
              else if (extractedData.category === "BC") updated.community = "BC (Backward Class)";
              else if (extractedData.category === "MBC") updated.community = "MBC (Most Backward Class)";
              else if (extractedData.category === "OBC") updated.community = "OBC (Other Backward Class)";
              else if (extractedData.category === "SC") updated.community = "SC (Scheduled Caste)";
              else if (extractedData.category === "ST") updated.community = "ST (Scheduled Tribe)";
            } else {
              updated[key] = extractedData[key];
            }
          }
        });

        if (extractedData.dob) {
          const birthYear = parseInt(extractedData.dob.split("-")[0]);
          if (!isNaN(birthYear)) {
            updated.age = new Date().getFullYear() - birthYear;
            if (updated.age >= 60) {
              updated.senior_citizen = "Yes";
            } else {
              updated.senior_citizen = "No";
            }
          }
        }
        return updated;
      });

      // Save document to SQLite via backend
      await saveDocumentMetadata("default_user", file, extractedData);

      alert(`AI OCR 3.0 successfully processed document! Document Type: ${extractedData.document_type || "Unknown"}`);
    } catch (err) {
      console.error(err);
      setUploadError(err.message || "Failed to process document");
    } finally {
      setIsUploading(false);
    }
  };

  const handleNextStep = async () => {
    if (step < totalSteps) {
      setStep(step + 1);
    } else {
      // Final step: Sync the user profile state back to the SQLite DB
      try {
        await updateProfile("default_user", profile);
        setPage("schemes");
      } catch (err) {
        console.error("Failed to save profile to DB:", err);
        alert("Failed to sync profile with database. Proceeding in offline mode.");
        setPage("schemes");
      }
    }
  };

  const stepLabels = [
    "Personal & Education",
    "Address & Occupation",
    "Family, Finance & Special Categories"
  ];

  return (
    <div style={styles.page}>
      <h2 style={styles.sectionTitle}>Build your profile</h2>
      <p style={{ color: colors.textSecondary, marginBottom: 24, marginTop: -16, fontSize: 14 }}>
        Step {step} of {totalSteps} — {stepLabels[step - 1]}
      </p>

      <div style={styles.progressBar}>
        <div style={styles.progressFill((step / totalSteps) * 100)} />
      </div>

      {/* ── Step 1: Personal & Education ── */}
      {step === 1 && (
        <>
          {/* Document Upload Section */}
          <div style={{ ...styles.card, marginBottom: 20, backgroundColor: "#f8fafc", border: `1px dashed ${colors.indigoMid}` }}>
            <h3 style={{ fontSize: 16, marginBottom: 12, color: colors.indigo, fontWeight: 700 }}>Auto-fill from Documents (AI OCR 3.0)</h3>
            <p style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 16 }}>
              Upload Aadhaar, PAN, Income Certificate, or Caste Certificate to automatically extract your details.
            </p>
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: "none" }}
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
            />
            <button
              style={{ ...styles.btnSecondary, width: "100%", justifyContent: "center", display: "flex", alignItems: "center", gap: 8, color: colors.indigo, border: `1px solid ${colors.indigoMid}`, background: colors.indigoLight, fontWeight: 700 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? "AI OCR 3.0 Reading..." : "📁 Upload Document (PDF/Image)"}
            </button>
            {uploadError && <p style={{ color: colors.danger, fontSize: 12, marginTop: 8, fontWeight: 500 }}>⚠️ {uploadError}</p>}
          </div>

          <div style={styles.card}>
            <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, fontSize: 14 }}>Personal Details</h4>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Full Name</label>
                <input style={styles.input} value={profile.name || ""} onChange={(e) => handleChange("name", e.target.value)} placeholder="e.g. Meenakshi Sundaram" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Date of Birth</label>
                  <input style={styles.input} type="date" value={profile.dob ? profile.dob.slice(0, 10) : ""} onChange={(e) => handleChange("dob", e.target.value)} />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Gender</label>
                  <select style={styles.select} value={profile.gender || ""} onChange={(e) => handleChange("gender", e.target.value)}>
                    <option value="">Select</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Transgender</option>
                  </select>
                </div>
              </div>
            </div>

            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Mobile Number</label>
                <input style={styles.input} type="tel" value={profile.mobile || ""} onChange={(e) => handleChange("mobile", e.target.value)} placeholder="10-digit number" maxLength={10} />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Email Address</label>
                <input style={styles.input} type="email" value={profile.email || ""} onChange={(e) => handleChange("email", e.target.value)} placeholder="e.g. name@domain.com" />
              </div>
            </div>

            <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, marginTop: 12, fontSize: 14 }}>Education Details</h4>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Highest Qualification</label>
                <select style={styles.select} value={profile.education || ""} onChange={(e) => handleChange("education", e.target.value)}>
                  <option value="">Select</option>
                  <option>No formal education</option>
                  <option>Primary (up to Class 5)</option>
                  <option>Middle School (up to Class 8)</option>
                  <option>Secondary (up to Class 10)</option>
                  <option>Higher Secondary (Class 12)</option>
                  <option>Diploma / ITI</option>
                  <option>Graduate (UG)</option>
                  <option>Post Graduate (PG)</option>
                  <option>Doctorate / Professional</option>
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: 10 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Currently Studying</label>
                  <select style={styles.select} value={profile.currently_studying || "No"} onChange={(e) => handleChange("currently_studying", e.target.value)}>
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>College/School Name</label>
                  <input style={styles.input} value={profile.school_college_name || ""} onChange={(e) => handleChange("school_college_name", e.target.value)} placeholder="Name of institution" />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Step 2: Address & Occupation ── */}
      {step === 2 && (
        <div style={styles.card}>
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, fontSize: 14 }}>Address Details</h4>
          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>District</label>
              <select style={styles.select} value={profile.district || ""} onChange={(e) => handleChange("district", e.target.value)}>
                <option value="">Select district</option>
                {TN_DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Taluk</label>
              <input style={styles.input} value={profile.taluk || ""} onChange={(e) => handleChange("taluk", e.target.value)} placeholder="e.g. Ambattur" />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 16 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Village/City</label>
              <input style={styles.input} value={profile.village_city || ""} onChange={(e) => handleChange("village_city", e.target.value)} placeholder="e.g. Mugappair" />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Pincode</label>
              <input style={styles.input} value={profile.pincode || ""} onChange={(e) => handleChange("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="600037" maxLength={6} />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Urban / Rural</label>
              <select style={styles.select} value={profile.urban_rural || ""} onChange={(e) => handleChange("urban_rural", e.target.value)}>
                <option value="">Select</option>
                <option>Urban</option>
                <option>Rural</option>
              </select>
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Full Street Address</label>
            <input style={styles.input} value={profile.address || ""} onChange={(e) => handleChange("address", e.target.value)} placeholder="e.g. Door No. 12, Nehru St" />
          </div>

          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, marginTop: 12, fontSize: 14 }}>Occupation</h4>
          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Occupation Type</label>
              <select style={styles.select} value={profile.occupation || ""} onChange={(e) => handleChange("occupation", e.target.value)}>
                <option value="">Select</option>
                <option>Farmer</option>
                <option>Agricultural Labourer</option>
                <option>Self-employed</option>
                <option>Salaried Employee</option>
                <option>Unemployed</option>
                <option>Student</option>
                <option>Daily Wage Worker</option>
                <option>Artisan / Weaver</option>
                <option>Fisherman</option>
                <option>Street Vendor</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Employment Status</label>
              <select style={styles.select} value={profile.employment_status || ""} onChange={(e) => handleChange("employment_status", e.target.value)}>
                <option value="">Select</option>
                <option>Employed</option>
                <option>Unemployed</option>
                <option>Self-Employed</option>
                <option>Retired</option>
                <option>Student</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3: Family, Finance & Special Categories ── */}
      {step === 3 && (
        <div style={styles.card}>
          {/* Financial Details */}
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, fontSize: 14 }}>Financial Details</h4>
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 16 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Annual Family Income (₹)</label>
              <input style={styles.input} type="number" value={profile.annual_income || ""} onChange={(e) => handleChange("annual_income", e.target.value)} placeholder="e.g. 96000" />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Income Cert Available?</label>
              <select style={styles.select} value={profile.income_cert_available || "No"} onChange={(e) => handleChange("income_cert_available", e.target.value)}>
                <option>Yes</option>
                <option>No</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Ration Card Type</label>
              <select style={styles.select} value={profile.ration_card_type || ""} onChange={(e) => handleChange("ration_card_type", e.target.value)}>
                <option value="">None</option>
                <option value="AAY">AAY (Antyodaya Anna Yojana - Rice Card)</option>
                <option value="PHH">PHH (Priority Household - Rice Card)</option>
                <option value="NPHH">NPHH (Non-Priority Household - White Card)</option>
              </select>
            </div>
          </div>

          {/* Family Details */}
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, marginTop: 12, fontSize: 14 }}>Family Details</h4>
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 16 }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Marital Status</label>
              <select style={styles.select} value={profile.marital || ""} onChange={(e) => handleChange("marital", e.target.value)}>
                <option value="">Select</option>
                <option>Single</option>
                <option>Married</option>
                <option>Widowed</option>
                <option>Divorced</option>
                <option>Separated</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Widow / Widower?</label>
              <select style={styles.select} value={profile.widow_widower || "No"} onChange={(e) => {
                handleChange("widow_widower", e.target.value);
                handleChange("isWidow", e.target.value); // Sync legacy field
              }}>
                <option>Yes</option>
                <option>No</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Family Members Count</label>
              <input style={styles.input} type="number" value={profile.familySize || ""} onChange={(e) => handleChange("familySize", e.target.value)} placeholder="4" />
            </div>
          </div>

          {/* Special Categories */}
          <h4 style={{ color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 16, marginTop: 12, fontSize: 14 }}>Special Categories</h4>
          <div style={styles.formGrid}>
            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 10 }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Person with Disability?</label>
                <select style={styles.select} value={profile.disability && profile.disability !== "None" ? "Yes" : "No"} onChange={(e) => handleChange("disability", e.target.value === "Yes" ? "Physical Disability" : "None")}>
                  <option>Yes</option>
                  <option>No</option>
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Percentage (%)</label>
                <input style={styles.input} type="number" value={profile.disability_percentage || ""} onChange={(e) => handleChange("disability_percentage", e.target.value)} placeholder="40" disabled={!profile.disability || profile.disability === "None"} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Is Farmer?</label>
                <select style={styles.select} value={profile.isFarmer || "No"} onChange={(e) => handleChange("isFarmer", e.target.value)}>
                  <option>Yes</option>
                  <option>No</option>
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Is Student?</label>
                <select style={styles.select} value={profile.isStudent || "No"} onChange={(e) => handleChange("isStudent", e.target.value)}>
                  <option>Yes</option>
                  <option>No</option>
                </select>
              </div>
            </div>
          </div>

          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>First Graduate in Family?</label>
              <select style={styles.select} value={profile.first_graduate || "No"} onChange={(e) => handleChange("first_graduate", e.target.value)}>
                <option>Yes</option>
                <option>No</option>
              </select>
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Senior Citizen? <span style={{ fontWeight: 400, color: colors.textMuted }}>(Auto-filled)</span></label>
              <input style={{ ...styles.input, backgroundColor: "#f3f4f6" }} value={profile.senior_citizen || "No"} readOnly />
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        <button
          style={{ ...styles.btnSecondary, background: colors.white, color: colors.textSecondary, border: `1px solid ${colors.border}` }}
          onClick={() => step > 1 ? setStep(step - 1) : null}
          disabled={step === 1}
        >
          ← Back
        </button>
        <button
          style={styles.btnPrimary}
          onClick={handleNextStep}
        >
          {step < totalSteps ? "Continue →" : "Find my schemes →"}
        </button>
      </div>
    </div>
  );
}
