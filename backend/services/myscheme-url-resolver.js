/**
 * Extracts direct scheme registration/application form URLs and application steps
 * from the myScheme v6 public scheme detail API.
 */
const fetch = require("node-fetch");

const MYSCHEME_BASE = "https://www.myscheme.gov.in";
const MYSCHEME_DETAIL_API = "https://api.myscheme.gov.in/schemes/v6/public/schemes";
const MYSCHEME_API_KEY = "tYTy5eEhlu9rFjyxuCr7ra7ACp4dv1RH8gWuHTDc";

const APPLY_LINK_RE = /(register|registration|apply|application|form|enroll|enrol|signup|sign-up|login|portal|beneficiary|e-?apply|kmut|umis|ssp|esevai|scholar)/i;
const SKIP_LINK_RE = /(guideline|manual|brochure|faq|order|notification|youtu\.be|youtube\.com|csccloud\.in)/i;

function isValidHttpUrl(val) {
  if (!val || typeof val !== "string") return false;
  const trimmed = val.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

function collectLinksFromProcessNodes(nodes, out = []) {
  if (!Array.isArray(nodes)) return out;
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    if (node.type === "link" && isValidHttpUrl(node.link)) {
      const label = Array.isArray(node.children)
        ? node.children.map((c) => c?.text || "").join(" ").trim()
        : "";
      out.push({ url: node.link.trim(), label });
    }
    if (Array.isArray(node.children)) {
      collectLinksFromProcessNodes(node.children, out);
    }
  }
  return out;
}

function stripMarkdownHtml(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestRegistrationUrl(enData, slug) {
  const appProcesses = Array.isArray(enData?.applicationProcess) ? enData.applicationProcess : [];
  const references = Array.isArray(enData?.schemeContent?.references) ? enData.schemeContent.references : [];

  // 1. Direct URL attached to Online applicationProcess entry
  const onlineProcWithUrl = appProcesses.find(
    (p) => /online/i.test(p?.mode || "") && isValidHttpUrl(p?.url)
  );
  if (onlineProcWithUrl) {
    return onlineProcWithUrl.url.trim();
  }

  // 2. Any applicationProcess entry with explicit URL
  const anyProcWithUrl = appProcesses.find((p) => isValidHttpUrl(p?.url));
  if (anyProcWithUrl) {
    return anyProcWithUrl.url.trim();
  }

  // 3. Explicit Application Form / Registration reference
  const regRef = references.find(
    (r) =>
      isValidHttpUrl(r?.url) &&
      APPLY_LINK_RE.test(r?.title || "") &&
      !SKIP_LINK_RE.test(r?.title || "")
  );
  if (regRef) {
    return regRef.url.trim();
  }

  // 4. Links embedded inside applicationProcess steps (prefer non-generic registration links)
  const embeddedLinks = [];
  for (const proc of appProcesses) {
    collectLinksFromProcessNodes(proc?.process, embeddedLinks);
  }
  const preferredEmbedded = embeddedLinks.find(
    (l) => !SKIP_LINK_RE.test(l.url) && (APPLY_LINK_RE.test(l.label) || APPLY_LINK_RE.test(l.url))
  );
  if (preferredEmbedded) {
    return preferredEmbedded.url;
  }
  const firstNonSkippedEmbedded = embeddedLinks.find((l) => !SKIP_LINK_RE.test(l.url));
  if (firstNonSkippedEmbedded) {
    return firstNonSkippedEmbedded.url;
  }

  // 5. Official portal reference
  const officialRef = references.find(
    (r) => isValidHttpUrl(r?.url) && /official|portal|website/i.test(r?.title || "")
  );
  if (officialRef) {
    return officialRef.url.trim();
  }

  // 6. Fallback directly to the Application Process anchor on myScheme
  return `${MYSCHEME_BASE}/schemes/${slug}#application-process`;
}

function buildApplicationProcessSummary(enData) {
  const appProcesses = Array.isArray(enData?.applicationProcess) ? enData.applicationProcess : [];
  if (!appProcesses.length) return null;
  const preferred = appProcesses.find((p) => /online/i.test(p?.mode || "")) || appProcesses[0];
  const cleaned = stripMarkdownHtml(preferred?.process_md || "");
  if (!cleaned) return null;
  const modePrefix = preferred?.mode ? `[${preferred.mode}] ` : "";
  return `${modePrefix}${cleaned}`.slice(0, 1200);
}

async function fetchMySchemeDetail(slug) {
  if (!slug) return null;
  const url = `${MYSCHEME_DETAIL_API}?slug=${encodeURIComponent(slug)}`;
  const res = await fetch(url, {
    timeout: 12000,
    headers: {
      "x-api-key": MYSCHEME_API_KEY,
      Origin: MYSCHEME_BASE,
      Referer: `${MYSCHEME_BASE}/`,
      Accept: "application/json, text/plain, */*",
    },
  });
  if (!res.ok) return null;
  const json = await res.json();
  const en = json?.data?.en;
  if (!en) return null;

  return {
    application_url: pickBestRegistrationUrl(en, slug),
    application_process: buildApplicationProcessSummary(en),
  };
}

module.exports = {
  fetchMySchemeDetail,
  pickBestRegistrationUrl,
  buildApplicationProcessSummary,
};
