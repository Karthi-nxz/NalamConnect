/**
 * Eligibility Matching Engine — Tamil Nadu Government Welfare Schemes
 * Matches a user profile against all active Tamil Nadu schemes and returns ranked results.
 */
const { getSchemes } = require("../db/database");

/**
 * Match a user profile against all active Tamil Nadu schemes.
 * Returns schemes sorted by match score descending.
 */
function matchSchemes(profile, options = {}) {
  const { sector, limit = 50 } = options;
  const schemes = getSchemes({ activeOnly: true, sector, limit: 500 });

  const results = schemes.map((scheme) => {
    const { score, reasons, missingCriteria } = scoreScheme(scheme, profile);
    return { ...scheme, matchScore: score, matchReasons: reasons, missingCriteria };
  });

  // Sort by score descending, filter out 0% matches
  return results
    .filter((s) => s.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

/**
 * Score a single Tamil Nadu scheme against a user profile.
 * Returns { score: 0-100, reasons: [], missingCriteria: [] }
 */
function scoreScheme(scheme, profile) {
  let eligibility = {};
  try {
    eligibility = JSON.parse(scheme.eligibility_structured || "{}");
  } catch {
    eligibility = {};
  }

  // If no structured data, give a baseline score based on sector match
  if (Object.keys(eligibility).length === 0) {
    return { score: 40, reasons: ["Potential match — verify eligibility directly"], missingCriteria: [] };
  }

  const reasons = [];
  const missingCriteria = [];
  let totalPoints = 0;
  let earnedPoints = 0;

  // ─── Hard criteria (each worth 20 pts) ────────────────────────────────────────

  // Age check
  if (eligibility.minimum_age) {
    totalPoints += 20;
    const userAge = parseInt(profile.age) || 0;
    if (userAge >= eligibility.minimum_age) {
      earnedPoints += 20;
      reasons.push(`Age ${userAge} meets minimum age of ${eligibility.minimum_age}`);
    } else if (userAge > 0) {
      missingCriteria.push(`Must be ${eligibility.minimum_age}+ years old`);
    } else {
      earnedPoints += 10; // unknown age — partial credit
    }
  }

  if (eligibility.maximum_age) {
    totalPoints += 10;
    const userAge = parseInt(profile.age) || 0;
    if (!userAge || userAge <= eligibility.maximum_age) {
      earnedPoints += 10;
    } else {
      missingCriteria.push(`Must be below ${eligibility.maximum_age} years old`);
    }
  }

  // Gender check
  if (eligibility.gender && !eligibility.gender.includes("Any")) {
    totalPoints += 20;
    const userGender = profile.gender;
    if (!userGender) {
      earnedPoints += 10; // unknown
    } else if (eligibility.gender.includes(userGender)) {
      earnedPoints += 20;
      reasons.push(`Gender match (${userGender})`);
    } else {
      missingCriteria.push(`Only for ${eligibility.gender.join(" / ")}`);
    }
  }

  // Occupation check
  if (eligibility.occupation && eligibility.occupation.length > 0 && !eligibility.occupation.includes("any")) {
    totalPoints += 25;
    const userOccupation = profile.occupation || "";
    const occupationMatch = eligibility.occupation.some(
      (o) =>
        o.toLowerCase() === userOccupation.toLowerCase() ||
        userOccupation.toLowerCase().includes(o.toLowerCase())
    );
    if (occupationMatch) {
      earnedPoints += 25;
      reasons.push(`Occupation matches (${userOccupation})`);
    } else if (!userOccupation) {
      earnedPoints += 10;
    } else {
      missingCriteria.push(`Must be: ${eligibility.occupation.join(", ")}`);
    }
  }

  // ─── Tamil Nadu specific: Farmer/Student/Widow status ────────────────────────

  // Farmer status
  if (eligibility.farmer_required === true) {
    totalPoints += 20;
    if (profile.isFarmer === "Yes" || profile.occupation === "Farmer" || profile.occupation === "Agricultural Labourer") {
      earnedPoints += 20;
      reasons.push("Qualifies as farmer/agricultural worker");
    } else if (!profile.isFarmer) {
      earnedPoints += 8;
    } else {
      missingCriteria.push("Must be a farmer or agricultural worker");
    }
  }

  // Student status
  if (eligibility.student_required === true) {
    totalPoints += 20;
    if (profile.isStudent === "Yes" || profile.occupation === "Student") {
      earnedPoints += 20;
      reasons.push("Student status confirmed");
    } else if (!profile.isStudent) {
      earnedPoints += 8;
    } else {
      missingCriteria.push("Must be a student currently enrolled");
    }
  }

  // Widow/Single Parent status
  if (eligibility.widow_required === true) {
    totalPoints += 15;
    if (profile.isWidow === "Yes" || profile.marital === "Widowed") {
      earnedPoints += 15;
      reasons.push("Widow/single parent status confirmed");
    } else if (!profile.isWidow) {
      earnedPoints += 5;
    } else {
      missingCriteria.push("Must be a widow or single parent");
    }
  }

  // Disability check
  if (eligibility.disability_required === true) {
    totalPoints += 15;
    if (profile.disability && profile.disability !== "None") {
      earnedPoints += 15;
      reasons.push(`Disability status qualifies (${profile.disability})`);
    } else if (!profile.disability) {
      earnedPoints += 5;
    } else {
      missingCriteria.push("Must have a certified disability");
    }
  }

  // ─── Soft criteria (each worth 10–15 pts) ────────────────────────────────────

  // Income check
  if (eligibility.income_category || eligibility.max_income_lakhs) {
    totalPoints += 15;
    const userIncome = profile.income || "";
    const isLowIncome = userIncome.includes("0-50000") || userIncome.includes("50000-100000") || userIncome.includes("100000-250000");
    const isBPL = isLowIncome || profile.bpl === "Yes";

    if (eligibility.income_category?.includes("BPL") && isBPL) {
      earnedPoints += 15;
      reasons.push("Income within BPL range");
    } else if (!userIncome) {
      earnedPoints += 7; // unknown
    } else if (isLowIncome) {
      earnedPoints += 10;
    }
  }

  // Community/Caste category check (Tamil Nadu uses BC/MBC/SC/ST/OBC)
  if (eligibility.caste_categories && eligibility.caste_categories.length > 0) {
    totalPoints += 15;
    const userCommunity = profile.community || profile.caste || "";

    // Normalize: extract short form from Tamil Nadu community labels
    const communityShort = userCommunity.includes("SC") ? "SC"
      : userCommunity.includes("ST") ? "ST"
      : userCommunity.includes("MBC") ? "MBC"
      : userCommunity.includes("OBC") ? "OBC"
      : userCommunity.includes("BC") ? "BC"
      : userCommunity.includes("General") || userCommunity.includes("Forward") ? "General"
      : userCommunity;

    if (!userCommunity) {
      earnedPoints += 7;
    } else if (
      eligibility.caste_categories.includes(communityShort) ||
      eligibility.caste_categories.includes(userCommunity) ||
      eligibility.caste_categories.includes("All")
    ) {
      earnedPoints += 15;
      reasons.push(`Community eligible (${communityShort})`);
    } else {
      missingCriteria.push(`Must belong to: ${eligibility.caste_categories.join(", ")}`);
    }
  }

  // District check (Tamil Nadu specific)
  if (eligibility.districts && eligibility.districts.length > 0) {
    totalPoints += 10;
    const userDistrict = profile.district || "";
    if (!userDistrict) {
      earnedPoints += 5;
    } else if (eligibility.districts.includes(userDistrict) || eligibility.districts.includes("All")) {
      earnedPoints += 10;
      reasons.push(`District eligible (${userDistrict})`);
    } else {
      missingCriteria.push(`Scheme available in specific districts only`);
    }
  }

  // Education level check
  if (eligibility.education_level) {
    totalPoints += 10;
    const userEdu = profile.education || "";
    const educationMap = {
      "graduate": ["Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
      "higher_secondary": ["Higher Secondary (Class 12)", "Diploma / ITI", "Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
      "secondary": ["Secondary (up to Class 10)", "Higher Secondary (Class 12)", "Diploma / ITI", "Graduate (UG)", "Post Graduate (PG)", "Doctorate / Professional"],
    };
    const requiredLevel = eligibility.education_level.toLowerCase();
    const qualifyingEduLevels = educationMap[requiredLevel] || [];

    if (!userEdu) {
      earnedPoints += 4;
    } else if (qualifyingEduLevels.some(e => userEdu.includes(e) || e.includes(userEdu))) {
      earnedPoints += 10;
      reasons.push(`Education qualification meets requirement`);
    } else {
      missingCriteria.push(`Must have ${eligibility.education_level} level education`);
    }
  }

  // Housing type check
  if (eligibility.housing_type && eligibility.housing_type.length > 0) {
    totalPoints += 10;
    const userHousing = profile.housing || "";
    if (!userHousing) {
      earnedPoints += 5;
    } else if (eligibility.housing_type.some((h) => userHousing.toLowerCase().includes(h.toLowerCase()))) {
      earnedPoints += 10;
      reasons.push(`Housing type qualifies (${userHousing})`);
    } else {
      missingCriteria.push(`Must be living in: ${eligibility.housing_type.join("/")}`);
    }
  }

  // Bank account
  if (eligibility.bank_account_required) {
    totalPoints += 5;
    if (profile.bankAccount === "Yes") {
      earnedPoints += 5;
      reasons.push("Has bank account");
    } else if (!profile.bankAccount) {
      earnedPoints += 3;
    }
  }

  // Calculate score
  const score = totalPoints > 0 ? Math.min(100, Math.round((earnedPoints / totalPoints) * 100)) : 50;

  return { score, reasons, missingCriteria };
}

module.exports = { matchSchemes, scoreScheme };
