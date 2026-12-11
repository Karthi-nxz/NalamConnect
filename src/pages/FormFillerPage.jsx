import { useState, useEffect, useRef } from "react";
import { colors, styles, TN_DISTRICTS } from "../constants";
import { uploadDocumentForOCR, getUserDocuments, updateProfile, getProfile } from "../api/profile-api";
import { getAuthSession } from "../api/auth-api";

const EXTENSION_FOLDER_PATH = "C:\\Users\\karth\\OneDrive\\Documents\\Projects\\yojana-ai\\NalamConnect\\extension";

function buildBookmarkletHref(data) {
  const clean = {
    name: data?.name || "",
    dob: normalizeDob(data?.dob || ""),
    age: data?.age ? String(data.age) : "",
    gender: data?.gender || "",
    mobile: data?.mobile || "",
    email: data?.email || "",
    pan_number: data?.pan_number || "",
    address: data?.address || "",
    district: data?.district || "",
    taluk: data?.taluk || "",
    village_city: data?.village_city || "",
    pincode: data?.pincode || "",
    annual_income: data?.annual_income ? String(data.annual_income) : "",
    occupation: data?.occupation || "",
    education: data?.education || "",
    marital: data?.marital || "",
    community: data?.community || data?.category || "",
    ration_card_type: data?.ration_card_type || "",
  };
  const payload = JSON.stringify(clean);
  const fnBody = `
    (function(){
      var p=${payload};
      var parts=String(p.name||'').trim().split(/\\s+/).filter(Boolean);
      var first=parts[0]||'', last=parts.length>1?parts.slice(1).join(' '):'';
      var n=function(s){return String(s||'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/\\b(txt|ddl|cmb|inp|fld|ctl\\d+)\\b/gi,' ').toLowerCase().replace(/[*:#()[\\]{}'"\`\\/\\\\]+/g,' ').replace(/[_-]+/g,' ').replace(/\\s+/g,' ').trim();};
      var fmtDob=function(d){var m=String(d||'').match(/^(\\d{4})-(\\d{2})-(\\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1]:d;};
      var sig=function(el){
        var a=[];
        if(el.id){a.push(el.id);try{var l=document.querySelector('label[for="'+CSS.escape(el.id)+'"]');if(l)a.push(l.innerText);}catch(e){}}
        var pl=el.closest('label');if(pl)a.push(pl.innerText);
        if(el.getAttribute('aria-label'))a.push(el.getAttribute('aria-label'));
        var li=el.closest('[role="listitem"],.form-group,.field-group,.MuiFormControl-root,.ant-form-item,tr');
        if(li){var hd=li.querySelector('[role="heading"],label,.form-label,.control-label,th');if(hd)a.push(hd.innerText);}
        var cur=el.parentElement;
        for(var d=0;d<4&&cur&&cur!==document.body;d++){
          if(cur.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea').length>1)break;
          var lb=cur.querySelector('label,legend,[role="heading"],.label,.field-label,th');
          if(lb)a.push(lb.innerText);
          cur=cur.parentElement;
        }
        var td=el.closest('td');if(td&&td.previousElementSibling)a.push(td.previousElementSibling.innerText);
        if(el.name)a.push(el.name);if(el.placeholder)a.push(el.placeholder);if(el.autocomplete&&el.autocomplete!=='off')a.push(el.autocomplete);
        return n(a.join(' '));
      };
      var setV=function(el,v){
        try{el.focus({preventScroll:true});}catch(e){}
        var proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
        var d=Object.getOwnPropertyDescriptor(proto,'value');
        if(d&&d.set)d.set.call(el,v);else el.value=v;
        try{el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:String(v)}));}catch(e){el.dispatchEvent(new Event('input',{bubbles:true}));}
        el.dispatchEvent(new Event('change',{bubbles:true}));
        el.dispatchEvent(new Event('blur',{bubbles:true}));
      };
      var rules=[
        [p.pan_number,/(\\bpan\\b|permanent account)/i,/(father|mother|parent|panchayat)/i],
        [p.email,/(e mail|\\bemail\\b|mail id)/i],
        [p.mobile,/(mobile|phone|contact no|whatsapp|\\btel\\b)/i,/(otp|alt|emergency|father|mother)/i],
        [p.dob,/(date of birth|\\bdob\\b|birth date|bday)/i,/(issue|expiry|start|end|marriage|death)/i,true],
        [p.gender,/(\\bgender\\b|\\bsex\\b)/i],
        [p.pincode,/(pin code|\\bpincode\\b|postal|zip)/i],
        [p.district,/(\\bdistrict\\b|\\bdist\\b)/i],
        [p.taluk,/(\\btaluk\\b|taluka|tehsil|block)/i],
        [p.village_city,/(village|town|\\bcity\\b|locality)/i],
        [p.address,/(address|street|door no|house no)/i,/(email|ip)/i],
        [p.annual_income,/(annual.*income|family.*income|\\bincome\\b)/i,/(cert|tax)/i],
        [p.occupation,/(occupation|profession|job)/i],
        [p.education,/(education|qualification|degree)/i],
        [p.marital,/(marital)/i],
        [p.community,/(community|caste|\\bcategory\\b)/i,/(ration|scheme|income)/i],
        [p.ration_card_type,/(ration card)/i],
        [first,/(first name|given name|\\bfname\\b)/i,/(father|mother|spouse|guardian)/i],
        [last,/(last name|surname|family name|\\blname\\b)/i,/(father|mother|spouse|guardian)/i],
        [p.name,/(full name|applicant name|beneficiary name|candidate name|student name|farmer name|your name|name of applicant|\\bname\\b)/i,/(father|mother|spouse|husband|wife|guardian|bank|school|college|scheme|village|district|user name|username|file name)/i]
      ];
      var count=0;
      document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=password]):not([type=file]),select,textarea').forEach(function(el){
        if(el.disabled||el.readOnly)return;
        var s=sig(el);
        var m=s?rules.find(function(r){return r[0]&&r[1].test(s)&&(!r[2]||!r[2].test(s));}):null;
        if(!m){
          if(el.type==='email'&&p.email)m=[p.email];
          else if(el.type==='tel'&&p.mobile)m=[p.mobile];
          else if(el.type==='date'&&p.dob)m=[p.dob,null,null,true];
        }
        if(!m)return;
        var v=String(m[0]);
        if(el.tagName==='SELECT'){
          var opts=Array.from(el.options).filter(function(o){return !o.disabled&&o.value!=='';});
          var opt=opts.find(function(o){return n(o.value)===n(v)||n(o.textContent)===n(v)||n(o.textContent).indexOf(n(v))>-1;});
          if(!opt)return;
          setV(el,opt.value);
        }else{
          if(m[3]&&el.type!=='date')v=fmtDob(v);
          setV(el,v);
        }
        el.style.outline='2px solid #1B7A4A';
        count++;
      });
      alert('NalamConnect Auto-Fill: populated '+count+' field(s).');
    })();
  `.replace(/\s+/g, " ").trim();
  return `javascript:${encodeURIComponent(fnBody)}`;
}

function normalizeDob(rawDob) {
  if (!rawDob || typeof rawDob !== "string") return "";
  const trimmed = rawDob.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const dmy = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "";
}

function computeAgeFromDob(dobStr) {
  const normalized = normalizeDob(dobStr);
  if (!normalized) return "";
  const birth = new Date(normalized);
  if (Number.isNaN(birth.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age <= 120 ? age : "";
}

function getIncomeBucket(val) {
  const inc = Number(val);
  if (!Number.isFinite(inc)) return "";
  if (inc <= 50000) return "0-50000";
  if (inc <= 100000) return "50000-100000";
  if (inc <= 250000) return "100000-250000";
  if (inc <= 500000) return "250000-500000";
  return "500000+";
}

export default function FormFillerPage({
  profile,
  setProfile,
  setPage,
  authUser,
  profileExists,
  profileCompletion,
  onProfileSaved,
}) {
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
    community: "",
    category: "",
    disability: "None",
    disability_percentage: "",
    isFarmer: "No",
    isStudent: "No",
    first_graduate: "No",
    senior_citizen: "No",
    sensitive_category_consent: false,
  });

  const [documents, setDocuments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autofilledFields, setAutofilledFields] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [extensionInstalled, setExtensionInstalled] = useState(
    typeof document !== "undefined" && document.documentElement.dataset.nalamconnectExt === "1"
  );
  const [showAutoFillHelper, setShowAutoFillHelper] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState("");
  const fileInputRef = useRef(null);
  const jsonInputRef = useRef(null);

  useEffect(() => {
    const onExtReady = () => setExtensionInstalled(true);
    window.addEventListener("nalamconnect:extension-ready", onExtReady);
    if (document.documentElement.dataset.nalamconnectExt === "1") {
      setExtensionInstalled(true);
    }
    return () => window.removeEventListener("nalamconnect:extension-ready", onExtReady);
  }, []);

  const syncProfileToExtension = (profilePayload) => {
    const token = getAuthSession()?.token || null;
    window.postMessage(
      {
        source: "nalamconnect-webapp",
        type: "SYNC_PROFILE",
        token,
        profile: profilePayload,
      },
      "*"
    );
    setShowAutoFillHelper(true);
  };

  const copyToClipboard = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(`Copied ${label}`);
      setTimeout(() => setCopiedNotice(""), 2500);
    } catch {
      setCopiedNotice(`Copy failed — select and copy: ${text}`);
    }
  };

  // Sync saved profile & authenticated user fields into the form
  useEffect(() => {
    setFormValues((prev) => ({
      ...prev,
      ...profile,
      name: profile?.name || (authUser?.name && authUser.name !== "User" ? authUser.name : prev.name),
      mobile: profile?.mobile || authUser?.mobile || prev.mobile,
      dob: normalizeDob(profile?.dob) || prev.dob,
      annual_income: profile?.annual_income ?? profile?.income ?? prev.annual_income ?? "",
      age: profile?.age ?? prev.age ?? "",
      familySize: profile?.familySize ?? profile?.family_members_count ?? prev.familySize ?? "",
      marital: profile?.marital || profile?.marital_status || prev.marital || "",
      widow_widower: profile?.widow_widower || profile?.widow_status || prev.widow_widower || "No",
      isFarmer: profile?.isFarmer || profile?.farmer_status || prev.isFarmer || "No",
      community: profile?.community || profile?.category || prev.community || "",
      sensitive_category_consent: Boolean(profile?.sensitive_category_consent),
    }));
    loadDocuments();
  }, [profile, authUser]);

  // Load past user documents from DB
  const loadDocuments = async () => {
    try {
      const data = await getUserDocuments();
      if (data && data.documents) {
        setDocuments(data.documents);
      }
    } catch (err) {
      console.error("Failed to load documents:", err);
    }
  };

  const handleInputChange = (field, value) => {
    setSaveError("");
    setStatusMessage("");
    setFormValues((prev) => {
      const updated = { ...prev, [field]: value };

      if (field === "dob" && value) {
        const computedAge = computeAgeFromDob(value);
        if (computedAge !== "") {
          updated.age = computedAge;
          updated.senior_citizen = computedAge >= 60 ? "Yes" : "No";
        }
      }
      if (field === "community") {
        updated.category = value;
      }
      if (field === "widow_widower") {
        updated.widow_status = value;
        updated.isWidow = value;
      }
      if (field === "isFarmer") {
        updated.farmer_status = value;
      }
      if (field === "currently_studying") {
        updated.education_status = value === "Yes" ? "Studying" : "Completed";
        updated.isStudent = value;
      }
      if (field === "annual_income") {
        updated.income = getIncomeBucket(value);
      }
      return updated;
    });

    if (autofilledFields[field]) {
      setAutofilledFields((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleConsentToggle = (checked) => {
    setSaveError("");
    setStatusMessage("");
    setFormValues((prev) => {
      if (checked) {
        return {
          ...prev,
          sensitive_category_consent: true,
          sensitive_category_consent_at: prev.sensitive_category_consent_at || new Date().toISOString(),
        };
      }
      return {
        ...prev,
        sensitive_category_consent: false,
        sensitive_category_consent_at: null,
        community: "",
        category: "",
        disability: "None",
        disability_status: "No",
        disability_percentage: "",
        widow_widower: "No",
        widow_status: "No",
        isWidow: "No",
        isFarmer: "No",
        farmer_status: "No",
      };
    });
  };

  // Run AI OCR on uploaded file
  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploading(true);
    setUploadError("");
    setSaveError("");
    setStatusMessage("");

    try {
      const extractedData = await uploadDocumentForOCR(file);
      const populatedValues = applyExtractedData(extractedData, file.name, "AI OCR 3.0");
      await loadDocuments();

      // Refresh profile state from backend since /profile/ocr also stores non-sensitive extracted fields
      const latest = await getProfile().catch(() => null);
      if (latest?.success && onProfileSaved) {
        onProfileSaved(latest);
      }
      syncProfileToExtension(latest?.profile || populatedValues);
    } catch (err) {
      console.error(err);
      setUploadError(err.message || "Failed to process document");
    } finally {
      setIsUploading(false);
    }
  };

  // Import manual user data from a JSON file
  const handleJsonUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError("");
    setSaveError("");
    setStatusMessage("");

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("JSON file must contain an object of user fields.");
      }
      const populatedValues = applyExtractedData(parsed, file.name, "Manual JSON Upload");
      syncProfileToExtension(populatedValues);
    } catch (err) {
      setUploadError(err.message || "Invalid JSON data file.");
    }
  };

  // Helper to apply OCR / JSON extracted data to form values and trigger glows
  const applyExtractedData = (extractedData, docName = "", sourceLabel = "AI OCR 3.0") => {
    const newGlows = {};
    const updatedValues = { ...formValues };

    Object.keys(extractedData).forEach((key) => {
      if (extractedData[key] !== null && extractedData[key] !== undefined && extractedData[key] !== "") {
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
          updatedValues.income = getIncomeBucket(extractedData[key]);
          newGlows.annual_income = true;
          newGlows.income = true;
        } else if (key === "dob") {
          const normalized = normalizeDob(String(extractedData[key]));
          if (normalized) {
            updatedValues.dob = normalized;
            newGlows.dob = true;
          }
        } else if (key === "category" || key === "community") {
          updatedValues.category = extractedData[key];
          updatedValues.community = extractedData[key];
          newGlows.category = true;
          newGlows.community = true;
        } else if (key === "disability") {
          updatedValues.disability = extractedData[key] === "Yes" ? "Physical Disability" : extractedData[key];
          updatedValues.disability_status = extractedData[key] && extractedData[key] !== "None" && extractedData[key] !== "No" ? "Yes" : "No";
          newGlows.disability = true;
        } else {
          updatedValues[key] = extractedData[key];
          newGlows[key] = true;
        }
      }
    });

    if (updatedValues.dob) {
      const computedAge = computeAgeFromDob(updatedValues.dob);
      if (computedAge !== "") {
        updatedValues.age = computedAge;
        updatedValues.senior_citizen = computedAge >= 60 ? "Yes" : "No";
        newGlows.age = true;
        newGlows.senior_citizen = true;
      }
    }

    setFormValues(updatedValues);
    setAutofilledFields(newGlows);
    setStatusMessage(
      `${sourceLabel} populated fields${docName ? ` from '${docName}'` : ""}. Review the details and click "Save & Store User Info" to persist all changes.`
    );

    setTimeout(() => {
      setAutofilledFields({});
    }, 3000);
    return updatedValues;
  };

  // Autofill form using document data already stored in SQLite DB
  const handleAutofillFromDbDoc = (doc) => {
    setUploadError("");
    setSaveError("");
    try {
      const extracted = typeof doc.extracted_data === "string" ? JSON.parse(doc.extracted_data) : doc.extracted_data;
      applyExtractedData(extracted, `${doc.document_type} (Stored in DB)`, "Stored Document");
    } catch (e) {
      console.error("Error parsing document data:", e);
      setUploadError("Failed to read stored document data.");
    }
  };

  // Save manual / OCR-populated user info to database
  const handleSaveUserInfo = async (e) => {
    e.preventDefault();
    setSaveError("");
    setStatusMessage("");

    if (!formValues.name?.trim() || !formValues.dob || !formValues.gender) {
      setSaveError("Please fill in the required fields (Full Name, Date of Birth, Gender).");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        ...formValues,
        name: formValues.name.trim(),
        dob: normalizeDob(formValues.dob),
        marital_status: formValues.marital,
        income: getIncomeBucket(formValues.annual_income) || formValues.income,
        disability_status: formValues.disability && formValues.disability !== "None" ? "Yes" : "No",
        farmer_status: formValues.isFarmer,
        widow_status: formValues.widow_widower,
        education_status: formValues.currently_studying === "Yes" ? "Studying" : "Completed",
      };

      const savedData = await updateProfile("default_user", payload);
      if (savedData?.profile) {
        setProfile(savedData.profile);
      }
      if (onProfileSaved) {
        onProfileSaved(savedData);
      }
      syncProfileToExtension(savedData?.profile || payload);
      setStatusMessage("User information saved and stored in your NalamConnect profile database.");
    } catch (err) {
      console.error(err);
      setSaveError(err.message || "Failed to save user information. Please check your entries and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const completionPct = profileCompletion?.percentage ?? 0;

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
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>
            Powered by NalamConnect AI OCR 3.0
          </span>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: colors.indigo, margin: "8px 0 4px" }}>
            ⚡ AI Auto Form Filler
          </h1>
          <p style={{ fontSize: 14, color: colors.textSecondary, margin: 0 }}>
            Store your citizen details by entering or uploading data manually, or upload documents to extract information automatically with AI OCR.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {profileExists && (
            <span style={{
              padding: "6px 12px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 700,
              background: profileCompletion?.isComplete ? colors.greenLight : colors.saffronLight,
              color: profileCompletion?.isComplete ? colors.green : colors.saffron,
            }}>
              {profileCompletion?.isComplete ? `✓ Stored (${completionPct}%)` : `Profile ${completionPct}% Stored`}
            </span>
          )}
          <button
            type="button"
            onClick={() => setPage("schemes")}
            style={{
              ...styles.btnSecondary,
              background: colors.indigoLight,
              color: colors.indigo,
              border: `1px solid ${colors.indigoMid}`,
              padding: "9px 16px",
              fontSize: 13,
            }}
          >
            View Matched Schemes →
          </button>
        </div>
      </div>

      {statusMessage && (
        <div style={{
          padding: "12px 16px",
          borderRadius: 10,
          background: colors.greenLight,
          border: `1px solid ${colors.green}`,
          color: colors.green,
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 16,
        }}>
          ✓ {statusMessage}
        </div>
      )}

      {saveError && (
        <div style={{
          padding: "12px 16px",
          borderRadius: 10,
          background: colors.dangerLight,
          border: `1px solid ${colors.danger}`,
          color: colors.danger,
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 16,
        }}>
          ⚠️ {saveError}
        </div>
      )}

      {/* Double Panel Layout */}
      <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 24 }}>
        {/* Left Panel: Document OCR Uploader, Manual JSON Upload, & Stored DB Documents */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* OCR Uploader Card */}
          <div style={{
            ...styles.card,
            backgroundColor: "#f8fafc",
            border: `2px dashed ${colors.indigoMid}`,
            padding: 20,
            marginBottom: 0,
            boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
          }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: colors.indigo, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              ⚡ Upload Document (AI OCR)
            </h3>
            <p style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 14, lineHeight: 1.5 }}>
              Upload Aadhaar, PAN, Income Certificate, Caste Certificate, or Ration Card to extract and store your details automatically.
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
                padding: "10px 16px",
              }}
            >
              {isUploading ? "Extracting with OCR..." : "📁 Upload Document (PDF/Image)"}
            </button>

            <input
              type="file"
              ref={jsonInputRef}
              style={{ display: "none" }}
              accept=".json,application/json"
              onChange={handleJsonUpload}
            />

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              style={{
                ...styles.btnSecondary,
                width: "100%",
                justifyContent: "center",
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 10,
                backgroundColor: colors.white,
                color: colors.textSecondary,
                border: `1px solid ${colors.border}`,
                fontWeight: 600,
                fontSize: 13,
                padding: "8px 14px",
              }}
            >
              📄 Upload Manual Data (.json)
            </button>

            {uploadError && (
              <p style={{ color: colors.danger, fontSize: 12, marginTop: 10, marginBottom: 0, fontWeight: 500 }}>
                ⚠️ {uploadError}
              </p>
            )}
          </div>

          {/* Document Database Selector */}
          <div style={{
            ...styles.card,
            padding: 20,
            marginBottom: 0,
            flex: 1,
          }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary, marginBottom: 12 }}>
              Stored Documents ({documents.length})
            </h4>

            {documents.length === 0 ? (
              <p style={{ fontSize: 12, color: colors.textMuted, fontStyle: "italic", textAlign: "center", padding: "20px 0" }}>
                No documents saved yet. Upload a document above to extract and store its data.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 240, overflowY: "auto" }}>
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
                      transition: "all 0.15s ease-in-out",
                    }}
                    title="Click to populate form from this stored document"
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: colors.indigo }}>
                        📄 {doc.document_type}
                      </span>
                      <span style={{ fontSize: 11, color: colors.green, fontWeight: 700, background: colors.greenLight, padding: "2px 6px", borderRadius: 10 }}>
                        Stored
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

          {/* Browser Extension & Bookmarklet Auto-Fill Helper */}
          <div style={{
            ...styles.card,
            padding: 18,
            marginBottom: 0,
            background: showAutoFillHelper ? colors.greenLight : colors.white,
            border: `1px solid ${extensionInstalled || showAutoFillHelper ? colors.green : colors.border}`,
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, color: colors.indigo, margin: 0 }}>
                🧩 Auto-Fill External Forms
              </h4>
              <span style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 12,
                background: extensionInstalled ? colors.green : colors.saffronLight,
                color: extensionInstalled ? "#fff" : colors.saffron,
              }}>
                {extensionInstalled ? "Extension Active" : "Setup Available"}
              </span>
            </div>

            {extensionInstalled ? (
              <div>
                <p style={{ fontSize: 12, color: colors.green, margin: "0 0 10px", lineHeight: 1.5, fontWeight: 600 }}>
                  ✓ NalamConnect Auto-Fill Extension is connected and synced with your latest data. Open any scheme registration form to auto-fill it in 1 click.
                </p>
                <button
                  type="button"
                  onClick={() => setPage("schemes")}
                  style={{ ...styles.btnPrimary, width: "100%", padding: "9px 12px", fontSize: 12 }}
                >
                  Open Schemes & Apply →
                </button>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: 12, color: colors.textSecondary, margin: "0 0 10px", lineHeight: 1.5 }}>
                  Browsers block silent extension auto-install, so do a quick one-time load in Chrome/Edge (<b>Developer mode → Load unpacked</b>) or drag the bookmarklet below:
                </p>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                  <button
                    type="button"
                    onClick={() => copyToClipboard("chrome://extensions", "chrome://extensions")}
                    style={{
                      ...styles.btnSecondary,
                      flex: 1,
                      background: colors.white,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "6px 8px",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    1. Copy chrome://extensions
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(EXTENSION_FOLDER_PATH, "extension folder path")}
                    style={{
                      ...styles.btnSecondary,
                      flex: 1,
                      background: colors.white,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "6px 8px",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    2. Copy Folder Path
                  </button>
                </div>

                <div style={{
                  background: colors.white,
                  border: `1px dashed ${colors.saffron}`,
                  borderRadius: 8,
                  padding: "8px 10px",
                  textAlign: "center",
                }}>
                  <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>
                    Or drag to your Bookmarks bar (Zero install):
                  </div>
                  <a
                    href={buildBookmarkletHref(formValues)}
                    onClick={(e) => {
                      e.preventDefault();
                      setCopiedNotice("Drag this button onto your browser Bookmarks bar, then click it when on a registration form.");
                    }}
                    style={{
                      display: "inline-block",
                      background: colors.saffron,
                      color: "#fff",
                      textDecoration: "none",
                      padding: "6px 12px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    ⚡ NalamConnect Auto-Fill
                  </a>
                </div>

                {copiedNotice && (
                  <div style={{ fontSize: 11, color: colors.green, fontWeight: 600, marginTop: 8 }}>
                    ✓ {copiedNotice}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Manual Entry & OCR-Populated User Info Form */}
        <div style={{ ...styles.card, padding: 24, marginBottom: 0, boxShadow: "0 6px 20px rgba(0,0,0,0.03)" }}>
          <div style={{ borderBottom: `1px solid ${colors.border}`, paddingBottom: 16, marginBottom: 20 }}>
            <span style={styles.schemeBadge(colors.saffron, colors.saffronLight)}>
              Manual Entry & OCR Review
            </span>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: colors.indigo, marginTop: 8, marginBottom: 4 }}>
              Your Stored Citizen Information
            </h3>
            <p style={{ fontSize: 13, color: colors.textSecondary, margin: 0 }}>
              Enter or edit your information manually below, or upload a document on the left to auto-fill fields in green. Click Save to store your details.
            </p>
          </div>

          <form onSubmit={handleSaveUserInfo} className="form-panel-scroll">
              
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

              <label style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 8,
                background: colors.indigoLight,
                border: `1px solid ${colors.indigoMid}`,
                fontSize: 12,
                color: colors.textPrimary,
                marginBottom: 14,
                cursor: "pointer",
              }}>
                <input
                  type="checkbox"
                  checked={Boolean(formValues.sensitive_category_consent)}
                  onChange={(e) => handleConsentToggle(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I consent to store optional category details (Community, Disability, Farmer, Widow status) for government scheme eligibility matching.
                </span>
              </label>

              {formValues.sensitive_category_consent && (
                <div style={styles.formGroup}>
                  <label style={styles.label}>Community / Category</label>
                  <select
                    style={styles.select}
                    className={autofilledFields.community ? "autofilled-glow" : ""}
                    value={formValues.community || ""}
                    onChange={(e) => handleInputChange("community", e.target.value)}
                  >
                    <option value="">Select</option>
                    <option value="OC">General / OC</option>
                    <option value="BC">BC (Backward Class)</option>
                    <option value="MBC">MBC (Most Backward Class)</option>
                    <option value="OBC">OBC (Other Backward Class)</option>
                    <option value="SC">SC (Scheduled Caste)</option>
                    <option value="ST">ST (Scheduled Tribe)</option>
                  </select>
                </div>
              )}

              <div style={styles.formGrid}>
                <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 10 }}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Person with Disability?</label>
                    <select
                      style={styles.select}
                      className={autofilledFields.disability ? "autofilled-glow" : ""}
                      value={formValues.disability && formValues.disability !== "None" ? "Yes" : "No"}
                      onChange={(e) => handleInputChange("disability", e.target.value === "Yes" ? "Physical Disability" : "None")}
                      disabled={!formValues.sensitive_category_consent}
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
                      disabled={!formValues.sensitive_category_consent || !formValues.disability || formValues.disability === "None"}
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
                      disabled={!formValues.sensitive_category_consent}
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

              {/* Save Actions */}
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
                    padding: "12px",
                  }}
                >
                  {isSubmitting ? "Saving User Info..." : "💾 Save & Store User Info"}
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
                    padding: "12px 18px",
                    cursor: "pointer",
                  }}
                >
                  Schemes →
                </button>
              </div>
            </form>
          </div>
      </div>
    </div>
  );
}
