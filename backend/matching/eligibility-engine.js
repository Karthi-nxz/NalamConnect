/**
 * Eligibility Matching & Recommendation Engine — Tamil Nadu Government Welfare Schemes
 * Matches a user profile against active schemes and returns ranked results with
 * transparent Recommend % scores, qualification status, match reasons, missing conditions,
 * and condition-by-condition eligibility checks.
 */
const { getSchemes } = require("../db/database");

function getRecommendTier(score) {
  if (score >= 75) return "Highly Recommended";
  if (score >= 55) return "Good Match";
  if (score >= 35) return "Partial Match";
  return "Low Match";
}

function resolveUserAge(profile) {
  if (profile.age !== undefined && profile.age !== null && profile.age !== "") {
    const parsed = parseInt(profile.age, 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  if (profile.dob) {
    const year = parseInt(String(profile.dob).split("-")[0], 10);
    if (Number.isFinite(year)) return new Date().getFullYear() - year;
  }
  return 0;
}

function resolveAnnualIncome(profile) {
  if (profile.annual_income !== undefined && profile.annual_income !== null && profile.annual_income !== "") {
    const num = Number(profile.annual_income);
    if (Number.isFinite(num) && num >= 0) return num;
  }
  if (profile.monthly_income !== undefined && profile.monthly_income !== null && profile.monthly_income !== "") {
    const monthly = Number(profile.monthly_income);
    if (Number.isFinite(monthly) && monthly >= 0) return monthly * 12;
  }
  return null;
}

function isUserStudent(profile) {
  return (
    profile.isStudent === "Yes" ||
    profile.currently_studying === "Yes" ||
    profile.education_status === "Studying" ||
    profile.occupation === "Student" ||
    profile.employment_status === "Student"
  );
}

function isUserFarmer(profile) {
  return (
    profile.farmer_status === "Yes" ||
    profile.isFarmer === "Yes" ||
    profile.occupation === "Farmer" ||
    profile.occupation === "Agricultural Labourer"
  );
}

function isUserWidow(profile) {
  return (
    profile.widow_status === "Yes" ||
    profile.isWidow === "Yes" ||
    profile.widow_widower === "Yes" ||
    profile.marital === "Widow" ||
    profile.marital === "Widowed"
  );
}

function hasUserDisability(profile) {
  return (
    profile.disability_status === "Yes" ||
    (profile.disability && profile.disability !== "None" && profile.disability !== "No")
  );
}

function normalizeCommunity(profile) {
  const userCommunity = profile.community || profile.caste || profile.category || "";
  if (!userCommunity) return "";
  if (userCommunity.includes("SCA")) return "SCA";
  if (userCommunity.includes("SC")) return "SC";
  if (userCommunity.includes("ST")) return "ST";
  if (userCommunity.includes("DNC")) return "DNC";
  if (userCommunity.includes("MBC")) return "MBC";
  if (userCommunity.includes("BCM")) return "BCM";
  if (userCommunity.includes("OBC")) return "OBC";
  if (userCommunity.includes("BC")) return "BC";
  if (userCommunity.includes("OC") || userCommunity.includes("General") || userCommunity.includes("Forward")) return "OC";
  return userCommunity;
}

function buildEligibilityVerdict({ hardFail, missingCriteria, unverifiedCriteria, reasons, conditionChecks }) {
  let eligibilityStatus = "eligible";
  if (hardFail || missingCriteria.length > 0) {
    eligibilityStatus = "not_eligible";
  } else if (unverifiedCriteria.length > 0) {
    eligibilityStatus = "partial";
  }

  let eligibilitySummary = "";
  if (eligibilityStatus === "eligible") {
    eligibilitySummary =
      reasons.length > 0
        ? `You qualify for this scheme: ${reasons.slice(0, 3).join("; ")}.`
        : "You meet all checked eligibility conditions for this scheme.";
  } else if (eligibilityStatus === "partial") {
    eligibilitySummary = `You meet ${conditionChecks.filter((c) => c.status === "met").length} condition(s), but ${unverifiedCriteria.length} condition(s) could not be verified yet (${unverifiedCriteria.join("; ")}).`;
  } else {
    eligibilitySummary = `You do not currently qualify because ${missingCriteria.length} condition(s) are not met: ${missingCriteria.join("; ")}.`;
  }

  return { eligibilityStatus, eligibilitySummary };
}

/**
 * Match a user profile against all current latest active schemes.
 * Returns schemes sorted by matchScore descending.
 */
function matchSchemes(profile, options = {}) {
  const { sector, limit = 150, latestOnly = true, minScore = 0 } = options;
  const schemes = getSchemes({ activeOnly: true, latestOnly, sector, limit: 500 });

  const results = schemes.map((scheme) => {
    const evalResult = scoreScheme(scheme, profile);
    return {
      ...scheme,
      matchScore: evalResult.score,
      recommendTier: getRecommendTier(evalResult.score),
      matchReasons: evalResult.reasons,
      missingCriteria: evalResult.missingCriteria,
      unverifiedCriteria: evalResult.unverifiedCriteria,
      eligibilityStatus: evalResult.eligibilityStatus,
      eligibilitySummary: evalResult.eligibilitySummary,
      conditionChecks: evalResult.conditionChecks,
    };
  });

  return results
    .filter((s) => s.matchScore >= minScore)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

/**
 * Fallback text-based scoring for live-scraped schemes without structured JSON rules.
 */
function scoreFromText(scheme, profile) {
  const text = `${scheme.name || ""} ${scheme.description || ""} ${scheme.eligibility_text || ""} ${scheme.ministry || ""} ${scheme.sector || ""}`.toLowerCase();
  const reasons = [];
  const missingCriteria = [];
  const unverifiedCriteria = [];
  const conditionChecks = [];
  let score = 58;
  let hardMismatch = false;

  const age = resolveUserAge(profile);
  const gender = profile.gender || "";
  const student = isUserStudent(profile);
  const farmer = isUserFarmer(profile);
  const widow = isUserWidow(profile);
  const disabled = hasUserDisability(profile);
  const community = normalizeCommunity(profile);
  const annualIncome = resolveAnnualIncome(profile);

  // Tamil Nadu residency relevance
  if (/tamil nadu|tn |tn\.gov|tnesevai|tnega|tnhealth|tnadw|tnagrisnet/.test(text) || String(scheme.source_portal || "").startsWith("tn")) {
    if (profile.district) {
      score += 12;
      const msg = `Available for ${profile.district}, Tamil Nadu`;
      reasons.push(msg);
      conditionChecks.push({
        id: "state",
        label: "State / Region",
        requiredValue: "Tamil Nadu resident",
        userValue: `${profile.district}, Tamil Nadu`,
        status: "met",
        explanation: msg,
      });
    } else {
      score += 6;
      unverifiedCriteria.push("Confirm Tamil Nadu district in profile");
      conditionChecks.push({
        id: "state",
        label: "State / Region",
        requiredValue: "Tamil Nadu resident",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your district in profile to confirm regional eligibility.",
      });
    }
  }

  // Student & Education matching
  if (/scholar|student|college|university|pudhumai|tamil pudhalvan|mudhalvan|post-matric|pre-matric|education/.test(text)) {
    if (student) {
      score += 22;
      const msg = "Matches your student & education profile";
      reasons.push(msg);
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Enrolled student",
        userValue: "Student",
        status: "met",
        explanation: msg,
      });
    } else if (profile.education_status || profile.occupation) {
      score -= 18;
      const msg = "Primarily for enrolled students";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Enrolled student",
        userValue: profile.occupation || profile.education_status,
        status: "missing",
        explanation: msg,
      });
    } else {
      unverifiedCriteria.push("Student status not specified");
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Enrolled student",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Update your education/occupation status in profile.",
      });
    }
  }

  // Women / Girl / Maternity / Widow targeting
  if (/women|woman|girl|mahila|magalir|maternity|pregnant|widow|bride|marriage/.test(text)) {
    if (gender === "Female") {
      score += 18;
      const msg = "Gender eligible (Female)";
      reasons.push(msg);
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: "Female",
        userValue: "Female",
        status: "met",
        explanation: msg,
      });
    } else if (gender === "Male") {
      score = Math.min(score, 20);
      hardMismatch = true;
      const msg = "Only for women / girl applicants";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: "Female",
        userValue: gender,
        status: "missing",
        explanation: msg,
      });
    } else if (!gender) {
      unverifiedCriteria.push("Gender not specified");
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: "Female",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your gender in profile to verify eligibility.",
      });
    }
  }

  if (/\bwidow\b/.test(text)) {
    if (widow) {
      reasons.push("Widow status confirmed");
      conditionChecks.push({
        id: "widow",
        label: "Marital / Widow Status",
        requiredValue: "Widow",
        userValue: "Widow",
        status: "met",
        explanation: "Widow status confirmed",
      });
    } else if (profile.marital) {
      score = Math.min(score, 22);
      hardMismatch = true;
      const msg = "Only for widow applicants";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "widow",
        label: "Marital / Widow Status",
        requiredValue: "Widow",
        userValue: profile.marital,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Farmer / Agriculture targeting
  if (/farmer|kisan|agri|crop|kuruvai|samba|irrigation|fishermen|fisherman/.test(text)) {
    if (farmer) {
      score += 22;
      const msg = "Matches your farmer / agriculture profile";
      reasons.push(msg);
      conditionChecks.push({
        id: "farmer",
        label: "Farmer / Occupation",
        requiredValue: "Farmer / Agricultural worker",
        userValue: profile.occupation || "Farmer",
        status: "met",
        explanation: msg,
      });
    } else if (profile.occupation) {
      score -= 22;
      hardMismatch = true;
      const msg = "Targeted at farmers / agricultural workers";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "farmer",
        label: "Farmer / Occupation",
        requiredValue: "Farmer / Agricultural worker",
        userValue: profile.occupation,
        status: "missing",
        explanation: msg,
      });
    } else {
      unverifiedCriteria.push("Occupation / farmer status not specified");
      conditionChecks.push({
        id: "farmer",
        label: "Farmer / Occupation",
        requiredValue: "Farmer / Agricultural worker",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Specify your occupation in profile.",
      });
    }
  }

  // Disability targeting
  if (/differently abled|disability|pwd|divyang|udid/.test(text)) {
    if (disabled) {
      score += 22;
      const msg = "Matches disability support criteria";
      reasons.push(msg);
      conditionChecks.push({
        id: "disability",
        label: "Disability Status",
        requiredValue: "Certified disability",
        userValue: profile.disability || "Yes",
        status: "met",
        explanation: msg,
      });
    } else if (profile.sensitive_category_consent) {
      score -= 24;
      hardMismatch = true;
      const msg = "Requires certified disability";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "disability",
        label: "Disability Status",
        requiredValue: "Certified disability",
        userValue: "None",
        status: "missing",
        explanation: msg,
      });
    } else {
      unverifiedCriteria.push("Disability status not provided");
      conditionChecks.push({
        id: "disability",
        label: "Disability Status",
        requiredValue: "Certified disability",
        userValue: "Not provided",
        status: "unverified",
        explanation: "Enable optional category consent in profile if applicable.",
      });
    }
  }

  // Senior citizen targeting
  if (/old age|senior citizen/.test(text)) {
    if (age >= 60) {
      score += 22;
      const msg = `Age ${age} qualifies as senior citizen`;
      reasons.push(msg);
      conditionChecks.push({
        id: "age",
        label: "Age",
        requiredValue: "60+ years",
        userValue: `${age} years`,
        status: "met",
        explanation: msg,
      });
    } else if (age > 0) {
      score = Math.min(score, 20);
      hardMismatch = true;
      const msg = "Must be 60+ years old";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "age",
        label: "Age",
        requiredValue: "60+ years",
        userValue: `${age} years`,
        status: "missing",
        explanation: msg,
      });
    } else {
      unverifiedCriteria.push("Date of birth / age not provided");
      conditionChecks.push({
        id: "age",
        label: "Age",
        requiredValue: "60+ years",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your date of birth in profile.",
      });
    }
  }

  // SC/ST / Adi Dravidar community targeting
  if (/adi dravidar|sc\/st|sc\/sca\/st|scheduled caste|scheduled tribe/.test(text)) {
    if (["SC", "SCA", "ST"].includes(community)) {
      score += 20;
      const msg = `Community eligible (${community})`;
      reasons.push(msg);
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: "SC / SCA / ST",
        userValue: community,
        status: "met",
        explanation: msg,
      });
    } else if (community) {
      score = Math.min(score, 22);
      hardMismatch = true;
      const msg = "Targeted at SC / SCA / ST communities";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: "SC / SCA / ST",
        userValue: community,
        status: "missing",
        explanation: msg,
      });
    } else {
      unverifiedCriteria.push("Community category not provided");
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: "SC / SCA / ST",
        userValue: "Not provided",
        status: "unverified",
        explanation: "Provide community category in profile to verify.",
      });
    }
  }

  // Low income hints
  if (/bpl|below poverty|low income|poor families/.test(text)) {
    if (annualIncome !== null) {
      if (annualIncome <= 250000) {
        score += 10;
        const msg = `Annual income ₹${annualIncome.toLocaleString("en-IN")} fits low-income criteria`;
        reasons.push(msg);
        conditionChecks.push({
          id: "income",
          label: "Annual Family Income",
          requiredValue: "Low income / Up to ₹2,50,000/yr",
          userValue: `₹${annualIncome.toLocaleString("en-IN")}/yr`,
          status: "met",
          explanation: msg,
        });
      } else {
        score -= 15;
        const msg = "May require lower household income (up to ₹2,50,000/yr)";
        missingCriteria.push(msg);
        conditionChecks.push({
          id: "income",
          label: "Annual Family Income",
          requiredValue: "Up to ₹2,50,000/yr",
          userValue: `₹${annualIncome.toLocaleString("en-IN")}/yr`,
          status: "missing",
          explanation: msg,
        });
      }
    } else {
      unverifiedCriteria.push("Annual family income not provided");
      conditionChecks.push({
        id: "income",
        label: "Annual Family Income",
        requiredValue: "Low income / BPL",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your annual family income in profile.",
      });
    }
  }

  // General citizen services boost when no mismatch
  if (!hardMismatch && reasons.length === 0 && missingCriteria.length === 0) {
    reasons.push("Open citizen service / scheme — verify details on official portal");
  }

  const finalScore = Math.max(10, Math.min(96, Math.round(score)));
  const { eligibilityStatus, eligibilitySummary } = buildEligibilityVerdict({
    hardFail: hardMismatch,
    missingCriteria,
    unverifiedCriteria,
    reasons,
    conditionChecks,
  });

  return {
    score: finalScore,
    reasons,
    missingCriteria,
    unverifiedCriteria,
    eligibilityStatus,
    eligibilitySummary,
    conditionChecks,
  };
}

/**
 * Score a single scheme against a user profile.
 * Returns { score, reasons, missingCriteria, unverifiedCriteria, eligibilityStatus, eligibilitySummary, conditionChecks }
 */
function scoreScheme(scheme, profile = {}) {
  let eligibility = {};
  try {
    eligibility = JSON.parse(scheme.eligibility_structured || "{}");
  } catch {
    eligibility = {};
  }

  if (!eligibility || Object.keys(eligibility).length === 0) {
    return scoreFromText(scheme, profile);
  }

  const reasons = [];
  const missingCriteria = [];
  const unverifiedCriteria = [];
  const conditionChecks = [];
  let totalPoints = 0;
  let earnedPoints = 0;
  let hardFail = false;

  const userAge = resolveUserAge(profile);
  const annualIncome = resolveAnnualIncome(profile);
  const userGender = profile.gender || "";
  const student = isUserStudent(profile);
  const farmer = isUserFarmer(profile);
  const widow = isUserWidow(profile);
  const disabled = hasUserDisability(profile);
  const community = normalizeCommunity(profile);

  // Age checks
  if (eligibility.minimum_age) {
    totalPoints += 20;
    if (userAge >= eligibility.minimum_age) {
      earnedPoints += 20;
      const msg = `Age ${userAge} meets minimum age of ${eligibility.minimum_age}`;
      reasons.push(msg);
      conditionChecks.push({
        id: "minimum_age",
        label: "Minimum Age",
        requiredValue: `${eligibility.minimum_age}+ years`,
        userValue: `${userAge} years`,
        status: "met",
        explanation: msg,
      });
    } else if (userAge > 0) {
      hardFail = true;
      const msg = `Must be ${eligibility.minimum_age}+ years old`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "minimum_age",
        label: "Minimum Age",
        requiredValue: `${eligibility.minimum_age}+ years`,
        userValue: `${userAge} years`,
        status: "missing",
        explanation: msg,
      });
    } else {
      earnedPoints += 8;
      unverifiedCriteria.push(`Minimum age ${eligibility.minimum_age}+ (DOB not provided)`);
      conditionChecks.push({
        id: "minimum_age",
        label: "Minimum Age",
        requiredValue: `${eligibility.minimum_age}+ years`,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your Date of Birth in profile to verify age.",
      });
    }
  }

  if (eligibility.maximum_age) {
    totalPoints += 15;
    if (!userAge) {
      earnedPoints += 7;
      unverifiedCriteria.push(`Maximum age ${eligibility.maximum_age} (DOB not provided)`);
      conditionChecks.push({
        id: "maximum_age",
        label: "Maximum Age",
        requiredValue: `Up to ${eligibility.maximum_age} years`,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your Date of Birth in profile to verify age limit.",
      });
    } else if (userAge <= eligibility.maximum_age) {
      earnedPoints += 15;
      const msg = `Age ${userAge} is within ${eligibility.maximum_age} yrs limit`;
      reasons.push(msg);
      conditionChecks.push({
        id: "maximum_age",
        label: "Maximum Age",
        requiredValue: `Up to ${eligibility.maximum_age} years`,
        userValue: `${userAge} years`,
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = `Must be ${eligibility.maximum_age} years or younger`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "maximum_age",
        label: "Maximum Age",
        requiredValue: `Up to ${eligibility.maximum_age} years`,
        userValue: `${userAge} years`,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Gender check
  if (eligibility.gender && !eligibility.gender.includes("Any")) {
    totalPoints += 25;
    const reqGender = eligibility.gender.join(" / ");
    if (!userGender) {
      earnedPoints += 10;
      unverifiedCriteria.push(`Gender (${reqGender}) not provided`);
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: reqGender,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Select your gender in profile to confirm eligibility.",
      });
    } else if (eligibility.gender.includes(userGender)) {
      earnedPoints += 25;
      const msg = `Gender eligible (${userGender})`;
      reasons.push(msg);
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: reqGender,
        userValue: userGender,
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = `Only for ${reqGender} applicants`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "gender",
        label: "Gender",
        requiredValue: reqGender,
        userValue: userGender,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Student status
  if (eligibility.student_required === true) {
    totalPoints += 25;
    if (student) {
      earnedPoints += 25;
      const msg = "Student status confirmed";
      reasons.push(msg);
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Currently studying",
        userValue: "Student",
        status: "met",
        explanation: msg,
      });
    } else if (!profile.occupation && !profile.education_status && !profile.currently_studying) {
      earnedPoints += 10;
      unverifiedCriteria.push("Student status not specified");
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Currently studying",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Update whether you are currently studying in profile.",
      });
    } else {
      hardFail = true;
      const msg = "Must be a currently studying student";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "student",
        label: "Student Status",
        requiredValue: "Currently studying",
        userValue: profile.occupation || "Not studying",
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Farmer status
  if (eligibility.farmer_required === true) {
    totalPoints += 25;
    if (farmer) {
      earnedPoints += 25;
      const msg = "Farmer / agricultural status confirmed";
      reasons.push(msg);
      conditionChecks.push({
        id: "farmer",
        label: "Farmer Status",
        requiredValue: "Farmer / Agricultural worker",
        userValue: profile.occupation || "Farmer",
        status: "met",
        explanation: msg,
      });
    } else if (!profile.occupation && !profile.farmer_status && !profile.isFarmer) {
      earnedPoints += 8;
      unverifiedCriteria.push("Farmer status not specified");
      conditionChecks.push({
        id: "farmer",
        label: "Farmer Status",
        requiredValue: "Farmer / Agricultural worker",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Set occupation or farmer status in profile.",
      });
    } else {
      hardFail = true;
      const msg = "Must be a farmer or agricultural worker";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "farmer",
        label: "Farmer Status",
        requiredValue: "Farmer / Agricultural worker",
        userValue: profile.occupation || "No",
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Occupation check
  if (eligibility.occupation && eligibility.occupation.length > 0 && !eligibility.occupation.includes("any")) {
    totalPoints += 20;
    const userOccupation = profile.occupation || "";
    const reqOcc = eligibility.occupation.join(" / ");
    const occupationMatch = eligibility.occupation.some(
      (o) =>
        o.toLowerCase() === userOccupation.toLowerCase() ||
        userOccupation.toLowerCase().includes(o.toLowerCase())
    );
    if (occupationMatch) {
      earnedPoints += 20;
      const msg = `Occupation matches (${userOccupation})`;
      reasons.push(msg);
      conditionChecks.push({
        id: "occupation",
        label: "Occupation",
        requiredValue: reqOcc,
        userValue: userOccupation,
        status: "met",
        explanation: msg,
      });
    } else if (!userOccupation) {
      earnedPoints += 8;
      unverifiedCriteria.push(`Occupation (${reqOcc}) not provided`);
      conditionChecks.push({
        id: "occupation",
        label: "Occupation",
        requiredValue: reqOcc,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your occupation in profile.",
      });
    } else {
      const msg = `Occupation required: ${reqOcc}`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "occupation",
        label: "Occupation",
        requiredValue: reqOcc,
        userValue: userOccupation,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Widow / Disability special statuses
  if (eligibility.widow_required === true) {
    totalPoints += 20;
    if (widow) {
      earnedPoints += 20;
      const msg = "Widow / single parent status confirmed";
      reasons.push(msg);
      conditionChecks.push({
        id: "widow",
        label: "Widow Status",
        requiredValue: "Widow / single parent",
        userValue: "Yes",
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = "Only for widow / single parent applicants";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "widow",
        label: "Widow Status",
        requiredValue: "Widow / single parent",
        userValue: profile.marital || "No",
        status: "missing",
        explanation: msg,
      });
    }
  }

  if (eligibility.disability_required === true) {
    totalPoints += 20;
    if (disabled) {
      earnedPoints += 20;
      const msg = "Certified disability status qualifies";
      reasons.push(msg);
      conditionChecks.push({
        id: "disability",
        label: "Disability Status",
        requiredValue: "Certified disability (40%+)",
        userValue: profile.disability || "Yes",
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = "Requires certified disability";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "disability",
        label: "Disability Status",
        requiredValue: "Certified disability (40%+)",
        userValue: "None",
        status: "missing",
        explanation: msg,
      });
    }
  }

  if (eligibility.widow_or_disability_required === true) {
    totalPoints += 20;
    if (widow || disabled) {
      earnedPoints += 20;
      const msg = widow ? "Widow status qualifies" : "Disability status qualifies";
      reasons.push(msg);
      conditionChecks.push({
        id: "widow_or_disability",
        label: "Widow / Disability Status",
        requiredValue: "Widow or differently abled",
        userValue: widow ? "Widow" : profile.disability || "Differently Abled",
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = "For widow or differently abled applicants";
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "widow_or_disability",
        label: "Widow / Disability Status",
        requiredValue: "Widow or differently abled",
        userValue: "Not applicable",
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Income check
  if (eligibility.max_income_lakhs || eligibility.income_category) {
    totalPoints += 20;
    const maxRupees = eligibility.max_income_lakhs ? eligibility.max_income_lakhs * 100000 : 250000;
    const reqIncome = `Up to ₹${maxRupees.toLocaleString("en-IN")}/yr`;

    if (annualIncome === null) {
      earnedPoints += 8;
      unverifiedCriteria.push(`Annual income (${reqIncome}) not provided`);
      conditionChecks.push({
        id: "income",
        label: "Annual Family Income",
        requiredValue: reqIncome,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Add your annual family income in profile to check income limit.",
      });
    } else if (annualIncome <= maxRupees) {
      earnedPoints += 20;
      const msg = `Annual income ₹${annualIncome.toLocaleString("en-IN")} is within ₹${maxRupees.toLocaleString("en-IN")} limit`;
      reasons.push(msg);
      conditionChecks.push({
        id: "income",
        label: "Annual Family Income",
        requiredValue: reqIncome,
        userValue: `₹${annualIncome.toLocaleString("en-IN")}/yr`,
        status: "met",
        explanation: msg,
      });
    } else {
      const msg = `Income limit: up to ₹${maxRupees.toLocaleString("en-IN")}/yr`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "income",
        label: "Annual Family Income",
        requiredValue: reqIncome,
        userValue: `₹${annualIncome.toLocaleString("en-IN")}/yr`,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Community / Caste category check
  if (eligibility.caste_categories && eligibility.caste_categories.length > 0 && !eligibility.caste_categories.includes("All")) {
    totalPoints += 20;
    const reqCastes = eligibility.caste_categories.join(", ");
    const expanded = new Set(eligibility.caste_categories);
    if (expanded.has("SC")) expanded.add("SCA");
    if (expanded.has("BC")) { expanded.add("BCM"); expanded.add("OBC"); }
    if (expanded.has("MBC")) expanded.add("DNC");
    if (expanded.has("General")) expanded.add("OC");

    if (!community) {
      earnedPoints += 8;
      unverifiedCriteria.push(`Community category (${reqCastes}) not provided`);
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: reqCastes,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Provide your community category (with optional consent) to verify.",
      });
    } else if (expanded.has(community)) {
      earnedPoints += 20;
      const msg = `Community category eligible (${community})`;
      reasons.push(msg);
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: reqCastes,
        userValue: community,
        status: "met",
        explanation: msg,
      });
    } else {
      hardFail = true;
      const msg = `Restricted to: ${reqCastes}`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "community",
        label: "Community / Category",
        requiredValue: reqCastes,
        userValue: community,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Rural / Urban check
  if (eligibility.urban_rural) {
    totalPoints += 15;
    if (!profile.urban_rural) {
      earnedPoints += 7;
      unverifiedCriteria.push(`${eligibility.urban_rural} area residence not specified`);
      conditionChecks.push({
        id: "urban_rural",
        label: "Area Type",
        requiredValue: eligibility.urban_rural,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Select Urban or Rural in profile.",
      });
    } else if (profile.urban_rural.toLowerCase() === eligibility.urban_rural.toLowerCase()) {
      earnedPoints += 15;
      const msg = `${profile.urban_rural} area eligible`;
      reasons.push(msg);
      conditionChecks.push({
        id: "urban_rural",
        label: "Area Type",
        requiredValue: eligibility.urban_rural,
        userValue: profile.urban_rural,
        status: "met",
        explanation: msg,
      });
    } else {
      const msg = `Scheme is targeted at ${eligibility.urban_rural} households`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "urban_rural",
        label: "Area Type",
        requiredValue: eligibility.urban_rural,
        userValue: profile.urban_rural,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Housing type check
  if (eligibility.housing_type && eligibility.housing_type.length > 0) {
    totalPoints += 15;
    const reqHousing = eligibility.housing_type.join(" / ");
    const userHousing = profile.house_ownership || profile.housing || "";
    if (!userHousing) {
      earnedPoints += 6;
      unverifiedCriteria.push(`Housing type (${reqHousing}) not specified`);
      conditionChecks.push({
        id: "housing",
        label: "Housing Type",
        requiredValue: reqHousing,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Select housing ownership/type in profile.",
      });
    } else if (eligibility.housing_type.some((h) => userHousing.toLowerCase().includes(h.toLowerCase()))) {
      earnedPoints += 15;
      const msg = `House ownership qualifies (${userHousing})`;
      reasons.push(msg);
      conditionChecks.push({
        id: "housing",
        label: "Housing Type",
        requiredValue: reqHousing,
        userValue: userHousing,
        status: "met",
        explanation: msg,
      });
    } else {
      const msg = `Housing must be: ${reqHousing}`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "housing",
        label: "Housing Type",
        requiredValue: reqHousing,
        userValue: userHousing,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Education level check
  if (eligibility.education_level) {
    totalPoints += 15;
    const reqEdu = eligibility.education_level.replace("_", " ");
    const userEdu = profile.education || "";
    const educationMap = {
      graduate: ["Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
      higher_secondary: ["Higher Secondary (Class 12)", "12th", "Diploma / ITI", "Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
      secondary: ["Secondary (up to Class 10)", "10th", "Higher Secondary (Class 12)", "Diploma / ITI", "Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
    };
    const qualifying = educationMap[eligibility.education_level.toLowerCase()] || [];
    if (!userEdu) {
      earnedPoints += 6;
      unverifiedCriteria.push(`Education (${reqEdu}) not specified`);
      conditionChecks.push({
        id: "education",
        label: "Education Level",
        requiredValue: reqEdu,
        userValue: "Not specified",
        status: "unverified",
        explanation: "Select your highest qualification in profile.",
      });
    } else if (qualifying.some((e) => userEdu.includes(e) || e.includes(userEdu))) {
      earnedPoints += 15;
      const msg = `Education (${userEdu}) meets requirement`;
      reasons.push(msg);
      conditionChecks.push({
        id: "education",
        label: "Education Level",
        requiredValue: reqEdu,
        userValue: userEdu,
        status: "met",
        explanation: msg,
      });
    } else {
      const msg = `Requires ${reqEdu} qualification`;
      missingCriteria.push(msg);
      conditionChecks.push({
        id: "education",
        label: "Education Level",
        requiredValue: reqEdu,
        userValue: userEdu,
        status: "missing",
        explanation: msg,
      });
    }
  }

  // Tamil Nadu state check
  if (eligibility.state === "Tamil Nadu") {
    totalPoints += 10;
    if (profile.district) {
      earnedPoints += 10;
      const msg = `Available in ${profile.district}, Tamil Nadu`;
      reasons.push(msg);
      conditionChecks.push({
        id: "state",
        label: "State Residency",
        requiredValue: "Tamil Nadu",
        userValue: `${profile.district}, Tamil Nadu`,
        status: "met",
        explanation: msg,
      });
    } else {
      earnedPoints += 6;
      unverifiedCriteria.push("Tamil Nadu district not provided");
      conditionChecks.push({
        id: "state",
        label: "State Residency",
        requiredValue: "Tamil Nadu",
        userValue: "Not specified",
        status: "unverified",
        explanation: "Select your Tamil Nadu district in profile.",
      });
    }
  }

  let score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 70;
  if (hardFail) {
    score = Math.min(score, 25);
  }
  score = Math.max(5, Math.min(100, score));

  const { eligibilityStatus, eligibilitySummary } = buildEligibilityVerdict({
    hardFail,
    missingCriteria,
    unverifiedCriteria,
    reasons,
    conditionChecks,
  });

  return {
    score,
    reasons,
    missingCriteria,
    unverifiedCriteria,
    eligibilityStatus,
    eligibilitySummary,
    conditionChecks,
  };
}

module.exports = { matchSchemes, scoreScheme };
