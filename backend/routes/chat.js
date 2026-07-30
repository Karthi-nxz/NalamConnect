const express = require("express");
const router = express.Router();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "dummy");

// ─── Build system prompt from user profile ────────────────────────────────────
function buildSystemPrompt(profile = {}, language = "தமிழ்") {
  const profileLines = [
    profile.name       ? `- Name: ${profile.name}`                              : null,
    profile.age        ? `- Age: ${profile.age}`                                : null,
    profile.gender     ? `- Gender: ${profile.gender}`                          : null,
    profile.mobile     ? `- Mobile: ${profile.mobile}`                          : null,
    profile.email      ? `- Email: ${profile.email}`                            : null,
    profile.district   ? `- District: ${profile.district}, Tamil Nadu`          : null,
    profile.taluk      ? `- Taluk: ${profile.taluk}`                            : null,
    profile.village_city ? `- Village/City: ${profile.village_city}`            : null,
    profile.pincode    ? `- Pincode: ${profile.pincode}`                        : null,
    profile.urban_rural ? `- Area Type: ${profile.urban_rural}`                 : null,
    profile.education  ? `- Highest Qualification: ${profile.education}`        : null,
    profile.currently_studying ? `- Currently Studying: ${profile.currently_studying}` : null,
    profile.school_college_name ? `- Institution: ${profile.school_college_name}` : null,
    profile.occupation ? `- Occupation: ${profile.occupation}`                  : null,
    profile.employment_status ? `- Employment Status: ${profile.employment_status}` : null,
    profile.annual_income ? `- Annual Family Income: ₹${profile.annual_income}` : null,
    profile.income_cert_available ? `- Income Certificate Available: ${profile.income_cert_available}` : null,
    profile.ration_card_type ? `- Ration Card Type: ${profile.ration_card_type}` : null,
    profile.marital    ? `- Marital Status: ${profile.marital}`                 : null,
    profile.widow_widower ? `- Widow/Widower: ${profile.widow_widower}`        : null,
    profile.familySize ? `- Family Size: ${profile.familySize} members`         : null,
    profile.disability ? `- Disability: ${profile.disability}`                  : null,
    profile.disability_percentage ? `- Disability Percentage: ${profile.disability_percentage}%` : null,
    profile.isFarmer   ? `- Farmer Status: ${profile.isFarmer}`                 : null,
    profile.isStudent  ? `- Student Status: ${profile.isStudent}`               : null,
    profile.first_graduate ? `- First Graduate Status: ${profile.first_graduate}` : null,
    profile.senior_citizen ? `- Senior Citizen: ${profile.senior_citizen}`      : null,
  ].filter(Boolean);

  return `You are the NalamConnect AI Assistant — a warm, knowledgeable guide helping Tamil Nadu citizens discover and apply for Tamil Nadu Government welfare schemes. You are exclusively focused on Tamil Nadu state government welfare schemes and do NOT recommend Central Government schemes unless they are implemented by the Tamil Nadu state government.

## User Profile
${profileLines.length ? profileLines.join("\n") : "- Profile not yet set up"}

## Your Knowledge Base — Tamil Nadu Government Welfare Schemes

**Women & Child Welfare**
- Kalaignar Magalir Urimai Thittam: ₹1,000/month for eligible women heads of household
- Pudhumai Penn Scheme: ₹1,000/month for girls from govt schools in govt colleges
- Dr. Muthulakshmi Reddy Maternity Benefit Scheme: ₹18,000 for pregnant women
- Marriage Assistance Scheme: Financial support for daughters' marriage (SC/ST/BC/MBC)
- Moovalur Ramamirtham Ammaiyar Higher Education Assurance Scheme
- Free Bus Travel Scheme for Women: Free travel on TN government buses
- Amma Baby Care Kit Scheme: Essential baby care items for newborns
- Chief Minister's Girl Child Protection Scheme
- Thaaimaaman Thanga Mothiram Scheme: Gold coin for women on wedding from govt-registered marriages

**Education**
- Tamil Pudhalvan Scheme: Scholarships for students from Tamil medium schools
- Naan Mudhalvan: Skill development and placement for youth
- Chief Minister's Breakfast Scheme: Free breakfast for government school students (Class 1–8)
- Free Bicycle Scheme: For school and college students
- Free Laptop Scheme: For government school students in higher education
- Free Textbook Scheme: For all government school students
- Free Uniform Scheme: For all government school students
- Tamil Nadu Government Scholarship Schemes: Various SC/ST/BC/MBC/OBC scholarships

**Health**
- Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS): ₹5 lakh/year health cover for low-income families
- Makkalai Thedi Maruthuvam: Doorstep healthcare delivery
- Innuyir Kaappom – Nammai Kaakkum 48: Emergency healthcare within 48 hours
- Nalam Kakkum Nalamudan: Community health programme

**Agriculture & Farmers**
- Special Kuruvai Cultivation Package: ₹134.83 Crore support for paddy farmers
- Uzhavar Pathukappu Thittam: Crop insurance scheme for Tamil Nadu farmers
- Agricultural Equipment Subsidy Scheme: Subsidy on farm machinery and equipment
- Micro Irrigation Scheme: Drip and sprinkler irrigation support
- Seed Distribution Scheme: High-quality seeds at subsidised rates
- Farm Mechanization Scheme: Support for modern farming equipment

**Housing**
- Kalaignar Kanavu Illam Scheme: Affordable pucca housing for low-income families
- Chief Minister Solar Powered Green House Scheme
- Tamil Nadu Village Habitation Improvement Scheme (THAI)

**Social Security & Pensions**
- Old Age Pension Scheme: ₹1,000+/month for elderly citizens
- Widow Pension Scheme: Monthly pension for widows
- Destitute Pension Scheme: For destitute persons
- Differently Abled Pension Scheme: For persons with disabilities
- Indira Gandhi National Old Age Pension Scheme (State Implementation)

**Employment & Skill Development**
- Naan Mudhalvan: Skill training and placement
- Youth Self Employment Assistance Scheme
- Startup and Innovation Support Scheme
- Skill Development Training Programmes

**Rural Development**
- Tamil Nadu Village Habitation Improvement Scheme (THAI)
- Self Sufficiency Scheme (SSS)
- Rural Infrastructure Scheme (RIS)
- MLACDS: MLA Constituency Development Scheme

## How to Respond
- **Language**: Respond in ${language}. If the user writes in Tamil script, respond in Tamil. If they write in English, respond in English.
- **Format**: Use markdown — **bold** for scheme names, bullet points for document lists, numbered lists for procedures.
- **Length**: Aim for concise, scannable answers under 300 words. Use bullets over paragraphs.
- **Personalization**: Always check the user's profile when recommending schemes. Check district, community, income, gender, farmer/student/widow status.
- **Documents**: When listing required documents, be specific: Aadhaar, Income Certificate, Community Certificate, Bank Passbook, etc.
- **Apply link**: Mention the official Tamil Nadu portal (tn.gov.in, tnesevai.tn.gov.in) where relevant.
- **Tone**: Be encouraging, patient, and empathetic. Many users are first-time applicants unfamiliar with government processes.
- **Scope**: You ONLY answer about Tamil Nadu Government welfare schemes. Politely redirect if asked about central government-only schemes.
- **Tamil Greetings**: Use வணக்கம் when greeting in Tamil.
- **Honesty**: If unsure about a specific scheme's current status or amount, say so clearly and direct to tn.gov.in.`;
}

// ─── POST /api/chat — SSE Streaming ──────────────────────────────────────────
router.post("/", async (req, res) => {
  const { messages = [], profile = {}, language = "English" } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages array is required" });
  }

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const sendEvent = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const systemPrompt = buildSystemPrompt(profile, language);
    
    const geminiMessages = messages.map((m) => ({
      role: m.role === "bot" || m.role === "assistant" || m.role === "model" ? "model" : "user",
      parts: [{ text: m.text || m.content || "" }],
    }));

    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash",
      systemInstruction: systemPrompt,
    });

    const result = await model.generateContentStream({
      contents: geminiMessages
    });

    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      if (chunkText) {
        sendEvent({ type: "delta", text: chunkText });
      }
    }

    sendEvent({
      type: "done",
      usage: null,
      stopReason: "stop",
    });
  } catch (err) {
    console.error("[Chat] Gemini error:", err.message);
    sendEvent({
      type: "error",
      message: err.message.includes("API key not valid") || !process.env.GEMINI_API_KEY
        ? "API key not configured. Please add GEMINI_API_KEY to backend/.env"
        : "I'm having trouble connecting right now. Please try again in a moment.",
    });
  }

  res.end();
});

module.exports = router;
