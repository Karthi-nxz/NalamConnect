import { useState, useEffect, useRef } from "react";
import { colors, styles, TN_DISTRICTS } from "../constants";
import { uploadDocumentForOCR, getUserDocuments, updateProfile } from "../api/profile-api";
import { createApplication } from "../api/schemes-api";

export default function FormFillerPage({ profile, setProfile, setPage, selectedScheme }) {
  const [formValues, setFormValues] = useState({
    name: "",
    age: "",
    dob: "",
    gender: "",
    mobile: "",
    email: "",
    pan_number: "",
    address: "",
    district: "",
    taluk: "",
    village_city: "",
    pincode: "",
    urban_rural: "",
    education: "",
    currently_studying: "No",
    school_college_name: "",
    occupation: "",
    employment_status: "",
    annual_income: "",
    income_cert_available: "No",
    ration_card_type: "",
    marital: "",
    widow_widower: "No",
    familySize: "",
    disability: "None",
    disability_percentage: "",
    isFarmer: "No",
    isStudent: "No",
    first_graduate: "No",
    senior_citizen: "No"
  });

  const [documents, setDocuments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autofilledFields, setAutofilledFields] = useState({});
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [generatedAppNumber, setGeneratedAppNumber] = useState("");
  const fileInputRef = useRef(null);

  // Load profile values on mount
  useEffect(() => {
    if (profile) {
      setFormValues((prev) => ({
        ...prev,
        ...profile,
        annual_income: profile.annual_income || profile.income || "",
        age: profile.age || "",
        // Sync custom profile properties to form
        familySize: profile.familySize || profile.family_members_count || ""
      }));
    }
    loadDocuments();
  }, [profile]);

  // Load past user documents from DB
  const loadDocuments = async () => {
    try {
      const data = await getUserDocuments("default_user");
      if (data && data.documents) {
        setDocuments(data.documents);
      }
    } catch (err) {
      console.error("Failed to load documents:", err);
    }
  };

  const handleInputChange = (field, value) => {
    setFormValues((prev) => {
      const updated = { ...prev, [field]: value };
      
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

    // Remove glow class on manual edit
    if (autofilledFields[field]) {
      setAutofilledFields((prev) => ({ ...prev, [field]: false }));
    }
  };

  // Run AI OCR on uploaded file
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError("");

    try {
      const extractedData = await uploadDocumentForOCR(file);
      applyExtractedData(extractedData, file.name);
      await loadDocuments(); // Reload documents list
    } catch (err) {
      console.error(err);
      setUploadError(err.message || "Failed to process document");
    } finally {
      setIsUploading(false);
    }
  };

  // Helper to apply OCR extracted data to form values and trigger glows
  const applyExtractedData = (extractedData, docName = "") => {
    const newGlows = {};
    const updatedValues = { ...formValues };

    Object.keys(extractedData).forEach((key) => {
      if (extractedData[key] !== null && extractedData[key] !== undefined) {
        if (key === "marital_status") {
          updatedValues.marital = extractedData[key];
          newGlows.marital = true;
        } else if (key === "highest_qualification") {
          updatedValues.education = extractedData[key];
          newGlows.education = true;
        } else if (key === "family_members_count") {
          updatedValues.familySize = String(extractedData[key]);
          newGlows.familySize = true;
        } else if (key === "annual_income") {
          updatedValues.annual_income = String(extractedData[key]);
          newGlows.annual_income = true;
          
          const income = extractedData.annual_income;
          if (income <= 50000) updatedValues.income = "0-50000";
          else if (income <= 100000) updatedValues.income = "50000-100000";
          else if (income <= 250000) updatedValues.income = "100000-250000";
          else if (income <= 500000) updatedValues.income = "250000-500000";
          else updatedValues.income = "500000+";
          newGlows.income = true;
        } else if (key === "category") {
          updatedValues.category = extractedData.category;
          newGlows.category = true;
          
          if (extractedData.category === "General") updatedValues.community = "General / Forward Caste";
          else if (extractedData.category === "BC") updatedValues.community = "BC (Backward Class)";
          else if (extractedData.category === "MBC") updatedValues.community = "MBC (Most Backward Class)";
          else if (extractedData.category === "OBC") updatedValues.community = "OBC (Other Backward Class)";
          else if (extractedData.category === "SC") updatedValues.community = "SC (Scheduled Caste)";
          else if (extractedData.category === "ST") updatedValues.community = "ST (Scheduled Tribe)";
          newGlows.community = true;
        } else {
          updatedValues[key] = extractedData[key];
          newGlows[key] = true;
        }
      }
    });

    if (extractedData.dob) {
      const birthYear = parseInt(extractedData.dob.split("-")[0]);
      if (!isNaN(birthYear)) {
        updatedValues.age = new Date().getFullYear() - birthYear;
        newGlows.age = true;
        if (updatedValues.age >= 60) {
          updatedValues.senior_citizen = "Yes";
          newGlows.senior_citizen = true;
        } else {
          updatedValues.senior_citizen = "No";
          newGlows.senior_citizen = true;
        }
      }
    }

    setFormValues(updatedValues);
    setAutofilledFields(newGlows);

    // Clear glow highlighting after 3 seconds
    setTimeout(() => {
      setAutofilledFields({});
    }, 3000);

    alert(`AI OCR 3.0 successfully processed document ${docName ? `'${docName}'` : ''}! Form fields populated.`);
  };

  // Autofill form using document data already stored in SQLite DB
  const handleAutofillFromDbDoc = (doc) => {
    try {
      const extracted = typeof doc.extracted_data === "string" ? JSON.parse(doc.extracted_data) : doc.extracted_data;
      applyExtractedData(extracted, `${doc.document_type} (From Database)`);
    } catch (e) {
      console.error("Error parsing document data:", e);
      alert("Failed to read document data.");
    }
  };

  // Form submission: save to database and redirect
  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (!formValues.name || !formValues.dob || !formValues.gender) {
      alert("Please fill in the required fields (Name, Date of Birth, Gender).");
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Sync manual/ocr data back to user profile table in DB
      const profileResult = await updateProfile("default_user", formValues);
      if (profileResult && profileResult.profile) {
        setProfile(profileResult.profile); // Update parent app state
      }

      // Generate a mock application number
      const prefix = selectedScheme?.name?.toUpperCase()?.replace(/[^A-Z]/g, "")?.slice(0, 5) || "SCH";
      const appNo = `NC-2026-TN-${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
      setGeneratedAppNumber(appNo);

      // 2. Save application to SQLite database applications table
      const appData = {
        scheme_name: selectedScheme?.name || "General Welfare Scheme",
        application_number: appNo,
        submission_date: new Date().toISOString().split("T")[0],
        status: "Applied",
        remarks: "Submitted securely via NalamConnect AI Form Filler (OCR 3.0)."
      };

      await createApplication(appData);

      // 3. Create simulated entry in government sandbox so sync features work
      await fetch("http://localhost:3001/api/applications/gov-sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          application_number: appNo,
          scheme_name: selectedScheme?.name || "General Welfare Scheme",
          status: "Applied",
          remarks: "Application received and queueing for verification by Block Development Officer."
        })
      }).catch(() => {});

      setSubmitSuccess(true);
    } catch (err) {
      console.error(err);
      alert("Failed to submit application to database. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedScheme) {
    return (
      <div style={styles.page}>
        <div style={{ textAlign: "center", padding: "48px 24px", color: colors.textMuted }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontWeight: 700, color: colors.indigo, marginBottom: 8 }}>No scheme selected</div>
          <button style={styles.btnPrimary} onClick={() => setPage("schemes")}>Go to Schemes</button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes autofillGlow {
          0% { box-shadow: 0 0 0 4px rgba(27, 122, 74, 0.35); border-color: ${colors.green}; background: ${colors.greenLight}; }
          100% { box-shadow: 0 0 0 0 transparent; }
        }
        .autofilled-glow {
          animation: autofillGlow 2.5s ease-out forwards;
        }
        .form-panel-scroll {
          max-height: calc(100vh - 240px);
          overflow-y: auto;
          padding-right: 8px;
        }
        .doc-item-row:hover {
          background-color: ${colors.indigoLight} !important;
          border-color: ${colors.indigoMid} !important;
        }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => setPage("schemes")}
          style={{
            background: "none",
            border: "none",
            color: colors.indigo,
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 14,
            display: "flex",
            alignItems: "center",
            gap: 6
          }}
        >
          ← Back to Schemes
        </button>
        <span style={{ fontSize: 13, color: colors.textMuted, fontWeight: 500 }}>
          Powered by NalamConnect AI OCR 3.0
        </span>
      </div>

      {submitSuccess ? (
        /* Success Overlay Screen */
        <div style={{
          ...styles.card,
          textAlign: "center",
          padding: "60px 40px",
          maxWidth: 600,
          margin: "40px auto",
          boxShadow: "0 10px 30px rgba(0,0,0,0.08)",
          borderRadius: 20,
          border: `1px solid ${colors.border}`,
          animation: "fadeSlideIn 0.5s ease"
        }}>
          <div style={{
            width: 80,
            height: 80,
            borderRadius: "50%",
            background: colors.greenLight,
            color: colors.green,
            fontSize: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 24px"
          }}>
            ✓
          </div>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: colors.indigo, marginBottom: 12 }}>
            Application Submitted!
          </h2>
          <p style={{ color: colors.textSecondary, fontSize: 15, marginBottom: 24, lineHeight: 1.6 }}>
            Your application for <b>{selectedScheme.name}</b> has been successfully submitted and stored in your profile tracker database.
          </p>

          <div style={{
            background: colors.indigoLight,
            padding: "16px 20px",
            borderRadius: 12,
            marginBottom: 32,
            border: `1px solid ${colors.indigo}15`
          }}>
            <div style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>
              Your Track Number
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: colors.indigo, letterSpacing: 1 }}>
              {generatedAppNumber}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => setPage("tracker")}
              style={{ ...styles.btnPrimary, background: colors.indigo }}
            >
              📋 Track Application Status
            </button>
            <button
              type="button"
              onClick={() => setPage("schemes")}
              style={{ ...styles.btnSecondary, background: colors.white, color: colors.textSecondary, border: `1px solid ${colors.border}` }}
            >
              Find More Schemes
            </button>
          </div>
        </div>
      ) : (
        /* Double Panel Layout */
        <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 24 }}>
          
          {/* Left Panel: AI OCR 3.0 Document Uploader */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* OCR Uploader Card */}
            <div style={{
              ...styles.card,
              backgroundColor: "#f8fafc",
              border: `2px dashed ${colors.indigoMid}`,
              padding: 20,
              boxShadow: "0 4px 12px rgba(0,0,0,0.02)"
            }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: colors.indigo, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                ⚡ AI OCR 3.0 Reader
              </h3>
              <p style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 16, lineHeight: 1.5 }}>
                Upload Aadhaar, PAN, Income Certificate, Caste Certificate, or Ration Card to fill this form instantly and update your DB profile.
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
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                style={{
                  ...styles.btnSecondary,
                  width: "100%",
                  justifyContent: "center",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: colors.indigoLight,
                  color: colors.indigo,
                  border: `1px solid ${colors.indigoMid}`,
                  fontWeight: 700,
                  fontSize: 14,
                  padding: "10px 16px"
                }}
              >
                {isUploading ? "Reading Document..." : "📁 Upload Document"}
              </button>

              {uploadError && (
                <p style={{ color: colors.danger, fontSize: 12, marginTop: 8, fontWeight: 500 }}>
                  ⚠️ {uploadError}
                </p>
              )}
            </div>

            {/* Document Database Selector */}
            <div style={{
              ...styles.card,
              padding: 20,
              flex: 1
            }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, marginBottom: 12 }}>
                Your Secure DB Documents ({documents.length})
              </h4>
              
              {documents.length === 0 ? (
                <p style={{ fontSize: 12, color: colors.textMuted, fontStyle: "italic", textAlign: "center", padding: "20px 0" }}>
                  No documents saved in DB. Upload above to store.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 280, overflowY: "auto" }}>
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="doc-item-row"
                      onClick={() => handleAutofillFromDbDoc(doc)}
                      style={{
                        padding: "10px 12px",
                        borderRadius: 8,
                        background: "#f9fafb",
                        border: `1px solid ${colors.border}`,
                        cursor: "pointer",
                        transition: "all 0.15s ease-in-out"
                      }}
                      title="Click to fill form with this document"
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: colors.indigo }}>
                          📄 {doc.document_type}
                        </span>
                        <span style={{ fontSize: 11, color: colors.green, fontWeight: 700, background: colors.greenLight, padding: "2px 6px", borderRadius: 10 }}>
                          SQLite
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: colors.textMuted, marginTop: 4 }}>
                        Uploaded {new Date(doc.upload_date).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Interactive Autofilled Form */}
          <div style={{ ...styles.card, padding: 24, boxShadow: "0 6px 20px rgba(0,0,0,0.03)" }}>
            <div style={{ borderBottom: `1px solid ${colors.border}`, paddingBottom: 16, marginBottom: 20 }}>
              <span style={styles.schemeBadge(colors.saffron, colors.saffronLight)}>
                EasyApply Extension
              </span>
              <h3 style={{ fontSize: 20, fontWeight: 800, color: colors.indigo, marginTop: 8, marginBottom: 4 }}>
                {selectedScheme.name}
              </h3>
              <p style={{ fontSize: 13, color: colors.textSecondary, margin: 0 }}>
                Verify details below. Autofill updates fields in green. Submission writes updates back to your profile.
              </p>
            </div>

            <form onSubmit={handleSubmitApplication} className="form-panel-scroll">
              
              {/* Section 1: Personal Information */}
              <h4 style={{ fontSize: 14, color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 12 }}>
                1. Personal Information
              </h4>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Full Name *</label>
                  <input
                    type="text"
                    style={styles.input}
                    className={autofilledFields.name ? "autofilled-glow" : ""}
                    value={formValues.name || ""}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    placeholder="Enter full name"
                    required
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Date of Birth *</label>
                    <input
                      type="date"
                      style={styles.input}
                      className={autofilledFields.dob ? "autofilled-glow" : ""}
                      value={formValues.dob ? formValues.dob.slice(0, 10) : ""}
                      onChange={(e) => handleInputChange("dob", e.target.value)}
                      required
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Gender *</label>
                    <select
                      style={styles.select}
                      className={autofilledFields.gender ? "autofilled-glow" : ""}
                      value={formValues.gender || ""}
                      onChange={(e) => handleInputChange("gender", e.target.value)}
                      required
                    >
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
                  <input
                    type="tel"
                    style={styles.input}
                    className={autofilledFields.mobile ? "autofilled-glow" : ""}
                    value={formValues.mobile || ""}
                    onChange={(e) => handleInputChange("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="10-digit mobile number"
                    maxLength={10}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address</label>
                  <input
                    type="email"
                    style={styles.input}
                    className={autofilledFields.email ? "autofilled-glow" : ""}
                    value={formValues.email || ""}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="e.g. name@domain.com"
                  />
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>PAN Card Number</label>
                  <input
                    type="text"
                    style={styles.input}
                    className={autofilledFields.pan_number ? "autofilled-glow" : ""}
                    value={formValues.pan_number || ""}
                    onChange={(e) => handleInputChange("pan_number", e.target.value.toUpperCase())}
                    placeholder="e.g. ABCDE1234F"
                    maxLength={10}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Age</label>
                  <input
                    type="number"
                    style={{ ...styles.input, backgroundColor: "#f3f4f6" }}
                    value={formValues.age || ""}
                    readOnly
                    placeholder="Auto-calculated"
                  />
                </div>
              </div>

              {/* Section 2: Address */}
              <h4 style={{ fontSize: 14, color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 12, marginTop: 10 }}>
                2. Address
              </h4>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>District *</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.district ? "autofilled-glow" : ""}
                    value={formValues.district || ""}
                    onChange={(e) => handleInputChange("district", e.target.value)}
                    required
                  >
                    <option value="">Select district</option>
                    {TN_DISTRICTS.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Taluk</label>
                  <input
                    type="text"
                    style={styles.input}
                    className={autofilledFields.taluk ? "autofilled-glow" : ""}
                    value={formValues.taluk || ""}
                    onChange={(e) => handleInputChange("taluk", e.target.value)}
                    placeholder="e.g. Ambattur"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 16 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Village/City</label>
                  <input
                    type="text"
                    style={styles.input}
                    className={autofilledFields.village_city ? "autofilled-glow" : ""}
                    value={formValues.village_city || ""}
                    onChange={(e) => handleInputChange("village_city", e.target.value)}
                    placeholder="e.g. Mugappair"
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Pincode</label>
                  <input
                    type="text"
                    style={styles.input}
                    className={autofilledFields.pincode ? "autofilled-glow" : ""}
                    value={formValues.pincode || ""}
                    onChange={(e) => handleInputChange("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="600037"
                    maxLength={6}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Urban / Rural</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.urban_rural ? "autofilled-glow" : ""}
                    value={formValues.urban_rural || ""}
                    onChange={(e) => handleInputChange("urban_rural", e.target.value)}
                  >
                    <option value="">Select</option>
                    <option>Urban</option>
                    <option>Rural</option>
                  </select>
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Full Street Address</label>
                <input
                  type="text"
                  style={styles.input}
                  className={autofilledFields.address ? "autofilled-glow" : ""}
                  value={formValues.address || ""}
                  onChange={(e) => handleInputChange("address", e.target.value)}
                  placeholder="e.g. Door No. 12, Nehru St"
                />
              </div>

              {/* Section 3: Education & Occupation */}
              <h4 style={{ fontSize: 14, color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 12, marginTop: 10 }}>
                3. Education & Occupation
              </h4>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Highest Qualification</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.education ? "autofilled-glow" : ""}
                    value={formValues.education || ""}
                    onChange={(e) => handleInputChange("education", e.target.value)}
                  >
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
                    <select
                      style={styles.select}
                      className={autofilledFields.currently_studying ? "autofilled-glow" : ""}
                      value={formValues.currently_studying || "No"}
                      onChange={(e) => handleInputChange("currently_studying", e.target.value)}
                    >
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>College/School Name</label>
                    <input
                      type="text"
                      style={styles.input}
                      className={autofilledFields.school_college_name ? "autofilled-glow" : ""}
                      value={formValues.school_college_name || ""}
                      onChange={(e) => handleInputChange("school_college_name", e.target.value)}
                      placeholder="Name of institution"
                    />
                  </div>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Occupation</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.occupation ? "autofilled-glow" : ""}
                    value={formValues.occupation || ""}
                    onChange={(e) => handleInputChange("occupation", e.target.value)}
                  >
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
                  <select
                    style={styles.select}
                    className={autofilledFields.employment_status ? "autofilled-glow" : ""}
                    value={formValues.employment_status || ""}
                    onChange={(e) => handleInputChange("employment_status", e.target.value)}
                  >
                    <option value="">Select</option>
                    <option>Employed</option>
                    <option>Unemployed</option>
                    <option>Self-Employed</option>
                    <option>Retired</option>
                    <option>Student</option>
                  </select>
                </div>
              </div>

              {/* Section 4: Financial & Family Details */}
              <h4 style={{ fontSize: 14, color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 12, marginTop: 10 }}>
                4. Financial & Family Details
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 16 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Annual Family Income (₹) *</label>
                  <input
                    type="number"
                    style={styles.input}
                    className={autofilledFields.annual_income ? "autofilled-glow" : ""}
                    value={formValues.annual_income || ""}
                    onChange={(e) => handleInputChange("annual_income", e.target.value)}
                    placeholder="e.g. 96000"
                    required
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Income Cert Available?</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.income_cert_available ? "autofilled-glow" : ""}
                    value={formValues.income_cert_available || "No"}
                    onChange={(e) => handleInputChange("income_cert_available", e.target.value)}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Ration Card Type</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.ration_card_type ? "autofilled-glow" : ""}
                    value={formValues.ration_card_type || ""}
                    onChange={(e) => handleInputChange("ration_card_type", e.target.value)}
                  >
                    <option value="">None</option>
                    <option value="AAY">AAY (Antyodaya Anna Yojana)</option>
                    <option value="PHH">PHH (Priority Household)</option>
                    <option value="NPHH">NPHH (Non-Priority Household)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 16 }}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Marital Status *</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.marital ? "autofilled-glow" : ""}
                    value={formValues.marital || ""}
                    onChange={(e) => handleInputChange("marital", e.target.value)}
                    required
                  >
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
                  <select
                    style={styles.select}
                    className={autofilledFields.widow_widower ? "autofilled-glow" : ""}
                    value={formValues.widow_widower || "No"}
                    onChange={(e) => handleInputChange("widow_widower", e.target.value)}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Family Size</label>
                  <input
                    type="number"
                    style={styles.input}
                    className={autofilledFields.familySize ? "autofilled-glow" : ""}
                    value={formValues.familySize || ""}
                    onChange={(e) => handleInputChange("familySize", e.target.value)}
                    placeholder="4"
                  />
                </div>
              </div>

              {/* Section 5: Special Categories */}
              <h4 style={{ fontSize: 14, color: colors.saffron, borderBottom: `1px solid ${colors.border}`, paddingBottom: 4, marginBottom: 12, marginTop: 10 }}>
                5. Special Categories
              </h4>
              <div style={styles.formGrid}>
                <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 10 }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Person with Disability?</label>
                    <select
                      style={styles.select}
                      className={autofilledFields.disability ? "autofilled-glow" : ""}
                      value={formValues.disability && formValues.disability !== "None" ? "Yes" : "No"}
                      onChange={(e) => handleInputChange("disability", e.target.value === "Yes" ? "Physical Disability" : "None")}
                    >
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Percentage (%)</label>
                    <input
                      type="number"
                      style={styles.input}
                      className={autofilledFields.disability_percentage ? "autofilled-glow" : ""}
                      value={formValues.disability_percentage || ""}
                      onChange={(e) => handleInputChange("disability_percentage", e.target.value)}
                      placeholder="40"
                      disabled={!formValues.disability || formValues.disability === "None"}
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Is Farmer?</label>
                    <select
                      style={styles.select}
                      className={autofilledFields.isFarmer ? "autofilled-glow" : ""}
                      value={formValues.isFarmer || "No"}
                      onChange={(e) => handleInputChange("isFarmer", e.target.value)}
                    >
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Is Student?</label>
                    <select
                      style={styles.select}
                      className={autofilledFields.isStudent ? "autofilled-glow" : ""}
                      value={formValues.isStudent || "No"}
                      onChange={(e) => handleInputChange("isStudent", e.target.value)}
                    >
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </div>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>First Graduate in Family?</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.first_graduate ? "autofilled-glow" : ""}
                    value={formValues.first_graduate || "No"}
                    onChange={(e) => handleInputChange("first_graduate", e.target.value)}
                  >
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Senior Citizen? <span style={{ fontWeight: 400, color: colors.textMuted }}>(Auto-filled)</span></label>
                  <input
                    type="text"
                    style={{ ...styles.input, backgroundColor: "#f3f4f6" }}
                    className={autofilledFields.senior_citizen ? "autofilled-glow" : ""}
                    value={formValues.senior_citizen || "No"}
                    readOnly
                  />
                </div>
              </div>

              {/* Submit Actions */}
              <div style={{ display: "flex", gap: 12, marginTop: 24, borderTop: `1px solid ${colors.border}`, paddingTop: 20 }}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    ...styles.btnPrimary,
                    flex: 1,
                    background: "linear-gradient(135deg, #1B7A4A 0%, #2E9D63 100%)",
                    boxShadow: "0 4px 12px rgba(27,122,74,0.25)",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 700,
                    cursor: "pointer",
                    color: "#fff",
                    padding: "12px"
                  }}
                >
                  {isSubmitting ? "Submitting Application..." : "⚡ Submit Application (1-Click)"}
                </button>
                <button
                  type="button"
                  onClick={() => setPage("schemes")}
                  style={{
                    ...styles.btnSecondary,
                    background: colors.white,
                    color: colors.textSecondary,
                    border: `1px solid ${colors.border}`,
                    borderRadius: 8,
                    padding: "12px",
                    cursor: "pointer"
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>

        </div>
      )}
    </div>
  );
}
