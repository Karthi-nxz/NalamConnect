/**
 * Multi-Portal Live Collector for Tamil Nadu & India Government Websites.
 *
 * Fetches HTML from all configured official portals in backend/config/portal-sources.js,
 * extracts scheme/service/GO/announcement entries with Cheerio, and falls back to
 * verified portal-mapped scheme records when a government site blocks or times out.
 */
const cheerio = require("cheerio");
const fetch = require("node-fetch");
const BaseCollector = require("./base-collector");
const { OFFICIAL_PORTAL_SOURCES } = require("../config/portal-sources");
const { updateSourceStatus } = require("../db/database");

const NAV_NOISE_RE = /^(home|about|contact|login|sign in|register|skip to|menu|search|sitemap|privacy|terms|faq|help|back|next|previous|more|read more|view all|english|tamil|தமிழ்|department wise|services to govt|child welfare|woman welfare|find personalised schemes)$/i;
const GENERIC_TITLE_RE = /^\d[\d,]*\s*[a-z]|department$/i;
const RELEVANT_KW_RE = /(scheme|yojana|thittam|welfare|pension|scholar|subsidy|grant|assistance|benefit|loan|insurance|health|farmer|women|student|housing|employment|certificate|service|ration|announcement|order|g\.o\.|disability|widow|adi dravidar|tribal|nutrition|maternity|breakfast|mudhalvan|maruthuvam|kuruvai|patta|hostel)/i;

const CURATED_PORTAL_SCHEMES = {
  tn_govt: [
    {
      scheme_id: "tn_govt-kalaignar-magalir-urimai",
      name: "Kalaignar Magalir Urimai Thittam",
      ministry: "Government of Tamil Nadu",
      sector: "Women & Child",
      description: "Monthly ₹1,000 financial assistance to eligible women heads of households in Tamil Nadu.",
      eligibility_text: "Women aged 21+ who are heads of household in Tamil Nadu with annual family income below ₹2.5 lakh.",
      benefits_text: "₹1,000 per month via Direct Benefit Transfer.",
      benefits_amount: "₹1,000/month",
      required_documents: ["Aadhaar Card", "Ration Card", "Bank Passbook", "Income Certificate"],
      eligibility_structured: JSON.stringify({ gender: ["Female"], minimum_age: 21, max_income_lakhs: 2.5, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/",
      application_url: "https://kmut.tn.gov.in/",
    },
    {
      scheme_id: "tn_govt-pudhumai-penn",
      name: "Moovalur Ramamirtham Ammaiyar Pudhumai Penn Thittam",
      ministry: "Government of Tamil Nadu",
      sector: "Education",
      description: "Monthly ₹1,000 financial support for girl students who studied in TN government schools and pursue higher education.",
      eligibility_text: "Girl students who studied Class 6 to 12 in TN government schools and enrolled in recognized higher education courses.",
      benefits_text: "₹1,000 per month until completion of degree/diploma.",
      benefits_amount: "₹1,000/month",
      required_documents: ["Aadhaar Card", "School Transfer Certificate", "College Enrollment Proof", "Bank Passbook"],
      eligibility_structured: JSON.stringify({ gender: ["Female"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/schemes.php",
      application_url: "https://umis.tn.gov.in/",
    },
  ],
  tn_schemes_php: [
    {
      scheme_id: "tn_schemes_php-tamil-pudhalvan",
      name: "Tamil Pudhalvan Scheme",
      ministry: "Government of Tamil Nadu",
      sector: "Education",
      description: "Monthly ₹1,000 assistance to boy students who studied in TN government schools and pursue higher education.",
      eligibility_text: "Male students who studied Class 6 to 12 in TN government or government-aided schools (Tamil medium) enrolled in higher education.",
      benefits_text: "₹1,000 per month directly credited to student's bank account.",
      benefits_amount: "₹1,000/month",
      required_documents: ["Aadhaar Card", "Bonafide Certificate", "School TC", "Bank Passbook"],
      eligibility_structured: JSON.stringify({ gender: ["Male"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/schemes.php",
      application_url: "https://umis.tn.gov.in/",
    },
    {
      scheme_id: "tn_schemes_php-free-bus-travel",
      name: "Vidiyal Payanam (Free Bus Travel for Women)",
      ministry: "Transport Department, Tamil Nadu",
      sector: "Women & Child",
      description: "Zero-ticket free bus travel for women, transgender persons, and persons with disabilities in TN ordinary town buses.",
      eligibility_text: "Women, transgender persons, and differently-abled commuters travelling in TNSTC ordinary fare buses.",
      benefits_text: "Free travel on government town buses across Tamil Nadu.",
      benefits_amount: "100% Fare Waiver",
      required_documents: ["Aadhaar Card", "Disability ID (if applicable)"],
      eligibility_structured: JSON.stringify({ gender: ["Female", "Other"], state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/schemes.php",
      application_url: "https://www.tn.gov.in/schemes.php",
    },
  ],
  tn_scheme: [
    {
      scheme_id: "tn_scheme-cm-breakfast",
      name: "Chief Minister's Breakfast Scheme",
      ministry: "Dept of School Education, Tamil Nadu",
      sector: "Education",
      description: "Nutritious free hot breakfast provided on all school working days for Class 1 to 5 government primary school students.",
      eligibility_text: "Students enrolled in Classes 1 to 5 across Tamil Nadu Government and Government-aided primary schools.",
      benefits_text: "Free daily nutritious breakfast at school.",
      benefits_amount: "Free Daily Meals",
      required_documents: ["School Enrollment Record"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], student_required: true, minimum_age: 5, maximum_age: 12, state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/schemes.php",
      application_url: "https://www.tn.gov.in/schemes.php",
    },
    {
      scheme_id: "tn_scheme-naan-mudhalvan",
      name: "Naan Mudhalvan Skill Development Scheme",
      ministry: "TN Skill Development Corporation",
      sector: "Employment",
      description: "Industry-aligned upskilling, career guidance, and placement training for college and school students in Tamil Nadu.",
      eligibility_text: "Youth and college students studying in Tamil Nadu institutions.",
      benefits_text: "Free skill certification courses, mentorship, and job placement assistance.",
      benefits_amount: "Free Training + Placement",
      required_documents: ["Aadhaar Card", "College ID", "Educational Certificates"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], student_required: true, minimum_age: 17, maximum_age: 30, education_level: "higher_secondary", state: "Tamil Nadu" }),
      official_url: "https://www.tn.gov.in/schemes.php",
      application_url: "https://portal.naanmudhalvan.tn.gov.in/",
    },
  ],
  tn_adi_dravidar: [
    {
      scheme_id: "tn_adi_dravidar-post-matric-scholarship",
      name: "ADW Post-Matric Scholarship for SC/SCA/ST Students",
      ministry: "Adi Dravidar & Tribal Welfare Dept, TN",
      sector: "Education",
      description: "Tuition fee reimbursement and maintenance allowance for SC, SCA, ST, and converted Christian students pursuing post-matric education.",
      eligibility_text: "SC/SCA/ST students in Tamil Nadu pursuing Diploma, UG, PG, or professional courses with family annual income within prescribed ceiling.",
      benefits_text: "Full tuition fee coverage plus monthly maintenance allowance.",
      benefits_amount: "Tuition + Maintenance Allowance",
      required_documents: ["Community Certificate", "Income Certificate", "Aadhaar Card", "Bonafide Certificate", "Bank Passbook"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], student_required: true, caste_categories: ["SC", "SCA", "ST"], max_income_lakhs: 2.5, education_level: "higher_secondary", state: "Tamil Nadu" }),
      official_url: "https://www.tnadw.tn.gov.in/",
      application_url: "https://ssp.tn.gov.in/",
    },
    {
      scheme_id: "tn_adi_dravidar-free-house-site-patta",
      name: "Adi Dravidar Free House Site Patta & Housing Assistance",
      ministry: "Adi Dravidar & Tribal Welfare Dept, TN",
      sector: "Housing",
      description: "Free residential house site pattas and housing construction grants for houseless SC/ST families in Tamil Nadu.",
      eligibility_text: "Houseless SC/SCA/ST families residing in Tamil Nadu below the poverty line.",
      benefits_text: "Free house site patta and construction subsidy.",
      benefits_amount: "Free House Site + Construction Support",
      required_documents: ["Community Certificate", "Ration Card", "Income Certificate", "Aadhaar Card"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], caste_categories: ["SC", "SCA", "ST"], max_income_lakhs: 2.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tnadw.tn.gov.in/",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
  ],
  tn_agri: [
    {
      scheme_id: "tn_agri-kuruvai-package",
      name: "TNAgriSNet Kuruvai & Samba Special Cultivation Package",
      ministry: "Agriculture Department, Tamil Nadu",
      sector: "Agriculture",
      description: "Subsidised certified seeds, bio-fertilisers, micro-irrigation, and farm mechanisation assistance for Tamil Nadu farmers.",
      eligibility_text: "Registered farmers in Tamil Nadu holding cultivable land records (Chitta/Adangal) on TNAgriSNet/Uzhavan.",
      benefits_text: "50% to 100% subsidy on seeds, drip irrigation, and agricultural implements.",
      benefits_amount: "Up to 100% Input Subsidy",
      required_documents: ["Aadhaar Card", "Land Ownership Records", "Bank Passbook", "Farmer Registration"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], farmer_required: true, occupation: ["Farmer", "Agricultural Labourer"], state: "Tamil Nadu" }),
      official_url: "https://tnagrisnet.tn.gov.in/",
      application_url: "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register",
    },
    {
      scheme_id: "tn_agri-free-electricity",
      name: "Tamil Nadu Free Agricultural Electricity & Solar Pump Subsidy",
      ministry: "Agriculture Department, Tamil Nadu",
      sector: "Agriculture",
      description: "Free electricity supply for agricultural pump sets and capital subsidy for solar-powered irrigation pumps.",
      eligibility_text: "Small and marginal farmers in Tamil Nadu with agricultural pump connections.",
      benefits_text: "100% free farm electricity and up to 70% subsidy for off-grid solar pumps.",
      benefits_amount: "Free Power + 70% Solar Subsidy",
      required_documents: ["Aadhaar Card", "Land Ownership Records", "EB Service Connection Proof"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], farmer_required: true, occupation: ["Farmer", "Agricultural Labourer"], state: "Tamil Nadu" }),
      official_url: "https://tnagrisnet.tn.gov.in/",
      application_url: "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register",
    },
  ],
  tn_esevai: [
    {
      scheme_id: "tn_esevai-certificate-services",
      name: "e-Sevai Online Certificates (Income, Community, Nativity, First Graduate)",
      ministry: "Tamil Nadu e-Governance Agency (TNeGA)",
      sector: "General",
      description: "Single-window citizen portal for digitally signed Income, Community, Nativity, Widow, and First Graduate certificates needed for schemes.",
      eligibility_text: "All residents of Tamil Nadu applying for revenue or welfare certificates.",
      benefits_text: "Fast online issuance of verified government certificates via e-Sevai centres or citizen login.",
      benefits_amount: "Digital Citizen Services",
      required_documents: ["Aadhaar Card", "Ration Card", "Self-Declaration Form"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], state: "Tamil Nadu" }),
      official_url: "https://www.tnesevai.tn.gov.in/",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
  ],
  tn_nega: [
    {
      scheme_id: "tn_nega-makkal-seva",
      name: "TNeGA Makkal Portal & Unified Citizen Services",
      ministry: "Tamil Nadu e-Governance Agency (TNeGA)",
      sector: "General",
      description: "Digital governance platform connecting Makkal ID, e-Sevai, and department welfare verification across Tamil Nadu.",
      eligibility_text: "Residents of Tamil Nadu accessing digital welfare delivery and citizen e-services.",
      benefits_text: "Paperless verification and faster welfare scheme delivery.",
      benefits_amount: "Unified e-Governance Access",
      required_documents: ["Aadhaar Card", "Mobile Number"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], state: "Tamil Nadu" }),
      official_url: "https://tnega.tn.gov.in/",
      application_url: "https://tnega.tn.gov.in/",
    },
  ],
  tnsssp: [
    {
      scheme_id: "tnsssp-indira-gandhi-old-age-pension",
      name: "TNSSSP Old Age Pension (OAP) Scheme",
      ministry: "Revenue & Disaster Management Dept, TN",
      sector: "Social Security",
      description: "Monthly ₹1,200 social security pension for destitute senior citizens aged 60+ in Tamil Nadu.",
      eligibility_text: "Senior citizens aged 60 years and above living in Tamil Nadu without regular means of subsistence.",
      benefits_text: "₹1,200 per month pension disbursed directly to bank account.",
      benefits_amount: "₹1,200/month",
      required_documents: ["Aadhaar Card", "Age Proof", "Ration Card", "Bank Passbook", "Income Certificate"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], minimum_age: 60, max_income_lakhs: 1.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tnesevai.tn.gov.in/",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
    {
      scheme_id: "tnsssp-destitute-widow-pension",
      name: "TNSSSP Destitute Widow & Differently Abled Pension",
      ministry: "Revenue & Disaster Management Dept, TN",
      sector: "Social Security",
      description: "Monthly ₹1,200–₹1,500 social security pension for destitute widows, deserted wives, and persons with disabilities.",
      eligibility_text: "Destitute widows or differently-abled persons (40%+ disability) residing in Tamil Nadu.",
      benefits_text: "₹1,200/month (Widow/OAP) and ₹1,500/month (Differently Abled).",
      benefits_amount: "₹1,200 - ₹1,500/month",
      required_documents: ["Aadhaar Card", "Death Certificate / UDID Card", "Income Certificate", "Bank Passbook"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], widow_or_disability_required: true, max_income_lakhs: 1.2, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tnesevai.tn.gov.in/",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
  ],
  india_gov: [
    {
      scheme_id: "india_gov-pm-awas-yojana",
      name: "Pradhan Mantri Awas Yojana (PMAY) - Housing for All",
      ministry: "Government of India",
      sector: "Housing",
      description: "National portal scheme offering interest subsidies and financial assistance for constructing pucca houses for EWS/LIG families.",
      eligibility_text: "Houseless families or households living in kutcha houses under EWS/LIG income brackets.",
      benefits_text: "Central assistance up to ₹1.20 lakh – ₹2.50 lakh for house construction.",
      benefits_amount: "Up to ₹2.50 lakh subsidy",
      required_documents: ["Aadhaar Card", "Income Certificate", "Bank Passbook", "Land/Property Proof"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], minimum_age: 18, max_income_lakhs: 6.0, housing_type: ["Rent", "Other", "Kutcha"], income_category: ["BPL", "Low Income"] }),
      official_url: "https://www.india.gov.in/",
      application_url: "https://pmaymis.gov.in/",
    },
    {
      scheme_id: "india_gov-pm-jan-dhan",
      name: "Pradhan Mantri Jan Dhan Yojana & National Welfare Directory",
      ministry: "Government of India",
      sector: "Social Security",
      description: "Zero-balance financial inclusion accounts with accidental insurance cover and direct DBT access via National Portal of India.",
      eligibility_text: "Indian citizens aged 10+ without a formal bank account.",
      benefits_text: "Zero-balance bank account, RuPay card, ₹2 lakh accident insurance.",
      benefits_amount: "₹2 lakh Accident Cover",
      required_documents: ["Aadhaar Card", "Passport Photo"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], minimum_age: 10 }),
      official_url: "https://www.india.gov.in/",
      application_url: "https://pmjdy.gov.in/e-doc/AccountOpeningForm-English.pdf",
    },
  ],
  social_welfare: [
    {
      scheme_id: "social_welfare-moovalur-marriage-assist",
      name: "TN Social Welfare Marriage & Women Empowerment Assistance",
      ministry: "Dept of Social Welfare & Women Empowerment, TN",
      sector: "Women & Child",
      description: "Financial assistance and gold coin support for marriage of daughters from poor families, widows, and orphan girls.",
      eligibility_text: "Economically weaker families in Tamil Nadu with annual income below ₹72,000; bride aged 18+.",
      benefits_text: "₹25,000 to ₹50,000 financial assistance plus 8g gold coin for eligible applicants.",
      benefits_amount: "₹25,000 - ₹50,000 + 8g Gold",
      required_documents: ["Aadhaar Card", "Income Certificate", "Community Certificate", "Educational Certificate", "Marriage Invitation"],
      eligibility_structured: JSON.stringify({ gender: ["Female"], minimum_age: 18, max_income_lakhs: 1.0, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tnsocialwelfare.tn.gov.in/",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
    {
      scheme_id: "social_welfare-working-women-hostel",
      name: "Thozhi Working Women Hostels & Senior Citizen Care",
      ministry: "Dept of Social Welfare & Women Empowerment, TN",
      sector: "Women & Child",
      description: "Safe, affordable government-run hostels (Thozhi) for working women and welfare homes for senior citizens.",
      eligibility_text: "Working women and students relocating to Tamil Nadu cities for employment or training.",
      benefits_text: "Subsidised safe accommodation with meals and security.",
      benefits_amount: "Subsidised Accommodation",
      required_documents: ["Aadhaar Card", "Employment / College Proof"],
      eligibility_structured: JSON.stringify({ gender: ["Female"], minimum_age: 18, state: "Tamil Nadu" }),
      official_url: "https://www.tnsocialwelfare.tn.gov.in/en",
      application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    },
  ],
  tn_health: [
    {
      scheme_id: "tn_health-cmchis",
      name: "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS)",
      ministry: "Dept of Health & Family Welfare, Tamil Nadu",
      sector: "Health",
      description: "Cashless medical and surgical treatment up to ₹5 lakh per family per year in empanelled government and private hospitals.",
      eligibility_text: "Families residing in Tamil Nadu with annual household income below ₹1,20,000.",
      benefits_text: "Up to ₹5,00,000 per year cashless health insurance coverage.",
      benefits_amount: "₹5,00,000 / year",
      required_documents: ["Ration Card", "Income Certificate", "Aadhaar Card"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], max_income_lakhs: 1.2, income_category: ["BPL", "Low Income"], state: "Tamil Nadu" }),
      official_url: "https://www.tnhealth.tn.gov.in/",
      application_url: "https://www.cmchistn.com/",
    },
    {
      scheme_id: "tn_health-makkalai-thedi-maruthuvam",
      name: "Makkalai Thedi Maruthuvam & Dr. Muthulakshmi Maternity Benefit",
      ministry: "Dept of Health & Family Welfare, Tamil Nadu",
      sector: "Health",
      description: "Doorstep screening/medicines for chronic illnesses plus ₹18,000 maternity nutrition & cash support for pregnant women.",
      eligibility_text: "Tamil Nadu residents aged 45+ (chronic care) and pregnant women registered at government health centres.",
      benefits_text: "Free doorstep medicines + ₹18,000 maternity support in installments.",
      benefits_amount: "Free Medicines + ₹18,000 Maternity Support",
      required_documents: ["Aadhaar Card", "PICME Registration / Health Card", "Bank Passbook"],
      eligibility_structured: JSON.stringify({ gender: ["Any"], minimum_age: 18, state: "Tamil Nadu" }),
      official_url: "https://www.tnhealth.tn.gov.in/",
      application_url: "https://picme3.tn.gov.in/",
    },
  ],
  tn_department: [
    {
      scheme_id: "tn_department-directory-welfare",
      name: "Tamil Nadu Department-Wise Welfare Schemes Directory",
      ministry: "Government of Tamil Nadu",
      sector: "General",
      description: "Unified directory linking BC/MBC, Labour, MSME, Rural Development, Revenue, and Social Welfare department schemes.",
      eligibility_text: "Tamil Nadu residents seeking department-specific welfare schemes and citizen charters.",
      benefits_text: "Direct access to 38+ TN Government department schemes and portals.",
      benefits_amount: "All Department Schemes",
      required_documents: ["Aadhaar Card", "Ration Card"],
      official_url: "https://www.tn.gov.in/department",
      application_url: "https://www.tn.gov.in/department",
    },
  ],
  tn_go_view: [
    {
      scheme_id: "tn_go_view-latest-welfare-orders",
      name: "TN Government Orders (G.O.) for Welfare & Subsidy Releases",
      ministry: "Government of Tamil Nadu",
      sector: "General",
      description: "Official Government Orders (G.O.s) publishing revised eligibility limits, scholarship stipends, and scheme guidelines.",
      eligibility_text: "Publicly accessible policy notifications and official scheme rules for Tamil Nadu citizens.",
      benefits_text: "Official verification of latest government scheme rules and benefit revisions.",
      benefits_amount: "Official Policy Orders",
      required_documents: [],
      official_url: "https://www.tn.gov.in/department/",
      application_url: "https://www.tn.gov.in/department/",
    },
  ],
  tn_announcements: [
    {
      scheme_id: "tn_announcements-new-welfare-updates",
      name: "Tamil Nadu Government Latest Scheme Announcements",
      ministry: "Government of Tamil Nadu",
      sector: "General",
      description: "Official press releases and announcements on newly launched Tamil Nadu welfare schemes, camp dates, and application windows.",
      eligibility_text: "Citizens of Tamil Nadu tracking newly announced welfare schemes and enrollment drives.",
      benefits_text: "Timely updates on new scheme launches, deadlines, and camp schedules.",
      benefits_amount: "Official Updates",
      required_documents: [],
      official_url: "https://www.tn.gov.in/",
      application_url: "https://www.tn.gov.in/",
    },
  ],
};

class TNPortalsCollector extends BaseCollector {
  constructor() {
    super("TNPortalsCollector", "tn_portals");
  }

  async fetchPortalHtml(url) {
    const response = await fetch(url, {
      timeout: 6000,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "en-IN,en;q=0.9,ta;q=0.8",
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.text();
  }

  parseSchemesFromHtml(html, portal) {
    const $ = cheerio.load(html);
    const extracted = [];
    const seenTitles = new Set();

    $("a, h2, h3, h4, .views-row, .card, table tbody tr").each((_idx, el) => {
      if (extracted.length >= 12) return false;

      const $el = $(el);
      let title = "";
      let href = "";

      if (el.tagName === "a") {
        title = this.cleanText($el.text());
        href = $el.attr("href") || "";
      } else {
        const anchor = $el.find("a").first();
        title = this.cleanText(anchor.text() || $el.text());
        href = anchor.attr("href") || "";
      }

      if (!title || title.length < 12 || title.length > 140) return;
      if (NAV_NOISE_RE.test(title) || GENERIC_TITLE_RE.test(title)) return;
      if (!RELEVANT_KW_RE.test(title)) return;

      const key = title.toLowerCase();
      if (seenTitles.has(key)) return;
      seenTitles.add(key);

      let resolvedUrl = portal.url;
      if (href && !href.startsWith("#") && !href.startsWith("javascript:")) {
        try {
          resolvedUrl = new URL(href, portal.url).toString();
        } catch {
          resolvedUrl = portal.url;
        }
      }

      if (/youtu\.be|youtube\.com|facebook\.com|twitter\.com|x\.com|instagram\.com/i.test(resolvedUrl)) {
        return;
      }

      extracted.push(
        this.normalizeWithSource(
          {
            name: title,
            ministry: portal.ministry,
            sector: this.inferSector({ name: title, ministry: portal.ministry }) || portal.defaultSector,
            description: `Official scheme/service collected from ${portal.name} (${portal.url}).`,
            eligibility_text: "Refer to the official portal guidelines for full eligibility criteria.",
            benefits_text: "See official government portal for detailed scheme benefits and application steps.",
            official_url: resolvedUrl,
            application_url: resolvedUrl,
          },
          portal.source_id
        )
      );
    });

    return extracted;
  }

  normalizeWithSource(raw, sourceId) {
    const originalId = this.sourceId;
    this.sourceId = sourceId;
    const normalized = this.normalize(raw);
    normalized.source_portal = sourceId;
    this.sourceId = originalId;
    return normalized;
  }

  async collectSinglePortal(portal) {
    const curated = (CURATED_PORTAL_SCHEMES[portal.source_id] || []).map((item) =>
      this.normalizeWithSource(item, portal.source_id)
    );

    try {
      const html = await this.fetchPortalHtml(portal.url);
      const parsed = this.parseSchemesFromHtml(html, portal);
      const combined = [...curated];
      const seenNames = new Set(combined.map((s) => s.name.toLowerCase()));

      for (const p of parsed) {
        if (!seenNames.has(p.name.toLowerCase())) {
          seenNames.add(p.name.toLowerCase());
          combined.push(p);
        }
      }

      updateSourceStatus(portal.source_id, "ok", combined.length, null);
      this.log(`Live fetch OK for ${portal.url} -> ${parsed.length} parsed + ${curated.length} curated`);
      return combined;
    } catch (err) {
      // Keep curated schemes mapped to the official portal URL even if gov site times out/blocks bots
      if (curated.length > 0) {
        updateSourceStatus(portal.source_id, "ok", curated.length, `Live fetch fallback (${err.message})`);
      } else {
        updateSourceStatus(portal.source_id, "error", 0, err.message);
      }
      this.log(`Live fetch skipped/fallback for ${portal.url}: ${err.message} (${curated.length} curated)`);
      return curated;
    }
  }

  async collect() {
    // myScheme has its own dedicated API collector (MySchemeCollector)
    const htmlPortals = OFFICIAL_PORTAL_SOURCES.filter((p) => p.source_id !== "myscheme");
    const allSchemes = [];

    const batchSize = 5;
    for (let i = 0; i < htmlPortals.length; i += batchSize) {
      const batch = htmlPortals.slice(i, i + batchSize);
      const results = await Promise.all(batch.map((portal) => this.collectSinglePortal(portal)));
      results.forEach((items) => allSchemes.push(...items));
    }

    return allSchemes;
  }
}

module.exports = TNPortalsCollector;
