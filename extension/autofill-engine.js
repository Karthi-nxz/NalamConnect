/**
 * Shared DOM Auto-Fill Engine for NalamConnect AI Auto-Fill Extension.
 * Supports standard HTML, Bootstrap, Tailwind, React/MUI, Ant Design, ASP.NET,
 * and Google Forms (Short Answer, Paragraph, Multiple Choice role="radio", Dropdown role="listbox", Date).
 */
(function initNalamConnectEngine() {
  if (window.NalamConnectAutoFill && window.NalamConnectAutoFill.version === 5) return;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function normalizeText(str) {
    return String(str || "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .replace(/\b(txt|ddl|cmb|inp|fld|ctl\d+|contentplaceholder\d*)\b/gi, " ")
      .replace(/'s\b/gi, "")
      .toLowerCase()
      .replace(/[*:#()[\]{}'"`/\\.,?]+/g, " ")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatDobForTextInput(dob) {
    const m = String(dob || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(dob || "");
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function isElementVisible(el) {
    if (!el || el.disabled || el.readOnly) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function countFormControls(container) {
    if (!container) return 0;
    return container.querySelectorAll(
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea'
    ).length;
  }

  function safeText(node, maxLen = 180) {
    if (!node) return "";
    const txt = (node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
    return txt.length > maxLen ? txt.slice(0, maxLen) : txt;
  }

  function collectLabelContext(el) {
    const texts = [];

    // 1. Google Forms / ARIA listitem heading
    const listItem = el.closest('[role="listitem"]');
    if (listItem) {
      const heading = listItem.querySelector('[role="heading"], .M7eMe');
      if (heading) texts.push(safeText(heading, 160));
    }

    // 2. Previous sibling of element, parent, and grandparent (handles col-4/col-8 rows and dt/dd)
    let node = el;
    for (let up = 0; up < 3 && node && node !== document.body; up++) {
      const prev = node.previousElementSibling;
      if (prev && countFormControls(prev) === 0) {
        const t = safeText(prev, 140);
        if (t) texts.push(t);
      }
      node = node.parentElement;
    }

    // 3. Walk up to 4 ancestors while the ancestor wraps only this single input/select/textarea
    let cur = el.parentElement;
    for (let depth = 0; depth < 4 && cur && cur !== document.body; depth++) {
      if (countFormControls(cur) > 1) break;
      const labelEl = cur.querySelector(
        "label, legend, [role='heading'], .label, .field-label, .form-label, .control-label, .MuiFormLabel-root, .ant-form-item-label, th, dt"
      );
      if (labelEl) {
        texts.push(safeText(labelEl, 160));
      } else {
        for (const child of cur.children) {
          if (child === el || child.contains(el)) continue;
          if (/^(LABEL|SPAN|P|DIV|STRONG|B|H[1-6]|TH|DT)$/.test(child.tagName) && countFormControls(child) === 0) {
            const t = safeText(child, 140);
            if (t) texts.push(t);
          }
        }
      }
      cur = cur.parentElement;
    }

    return texts.filter(Boolean);
  }

  function getFieldSignature(el, { includeAncestors = true } = {}) {
    const parts = [];
    if (el.id) {
      parts.push(el.id);
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) parts.push(safeText(lbl, 160));
      } catch {
        // ignore invalid selector edge cases
      }
    }
    const parentLabel = el.closest("label");
    if (parentLabel) parts.push(safeText(parentLabel, 160));

    if (el.getAttribute("aria-label")) parts.push(el.getAttribute("aria-label"));
    ["aria-labelledby", "aria-describedby"].forEach((attr) => {
      const val = el.getAttribute(attr);
      if (!val) return;
      val.split(/\s+/).forEach((refId) => {
        const ref = document.getElementById(refId);
        if (ref) parts.push(safeText(ref, 160));
      });
    });

    const td = el.closest("td");
    if (td && td.previousElementSibling && countFormControls(td.previousElementSibling) === 0) {
      parts.push(safeText(td.previousElementSibling, 160));
    }

    if (includeAncestors) {
      parts.push(...collectLabelContext(el));
    }

    if (el.name) parts.push(el.name);
    if (el.placeholder) parts.push(el.placeholder);
    if (el.title) parts.push(el.title);
    if (el.autocomplete && el.autocomplete !== "off" && el.autocomplete !== "on") {
      parts.push(el.autocomplete);
    }

    return normalizeText(parts.join(" "));
  }

  function setNativeValue(el, value) {
    try {
      el.focus({ preventScroll: true });
    } catch {
      // ignore focus restrictions
    }

    const proto =
      el.tagName === "SELECT"
        ? HTMLSelectElement.prototype
        : el.tagName === "TEXTAREA"
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    try {
      el.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: String(value) }));
    } catch {
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function getOptionAliases(targetValue, key) {
    const cleanTarget = normalizeText(targetValue);
    if (!cleanTarget) return [];
    const aliases = [cleanTarget];
    if (key === "gender") {
      if (cleanTarget === "male") aliases.push("m", "boy", "man");
      else if (cleanTarget === "female") aliases.push("f", "girl", "woman");
      else if (cleanTarget === "transgender") aliases.push("t", "tg", "other", "third gender", "prefer not to say");
    }
    return aliases;
  }

  function matchSelectOption(selectEl, targetValue, key) {
    const aliases = getOptionAliases(targetValue, key);
    if (!aliases.length) return null;

    const options = Array.from(selectEl.options || []).filter((o) => !o.disabled && o.value !== "");
    for (const alias of aliases) {
      const exact = options.find(
        (o) => normalizeText(o.value) === alias || normalizeText(o.textContent) === alias
      );
      if (exact) return exact.value;
    }

    for (const alias of aliases) {
      if (alias.length < 2) continue;
      const partial = options.find(
        (o) =>
          normalizeText(o.textContent).includes(alias) ||
          alias.includes(normalizeText(o.textContent))
      );
      if (partial) return partial.value;
    }
    return null;
  }

  function splitNameParts(fullName) {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return { full: "", first: "", last: "" };
    if (parts.length === 1) return { full: parts[0], first: parts[0], last: "" };
    return {
      full: parts.join(" "),
      first: parts[0],
      last: parts.slice(1).join(" "),
    };
  }

  const NON_APPLICANT_NAME_SKIP =
    /(father|mother|parent|spouse|husband|wife|guardian|nominee|bank|branch|school|college|institute|institution|university|scheme|village|district|taluk|company|firm|shop|business|user|login|file)\s+name|\b(username|filename)\b/i;

  function buildMatchers(profile) {
    const p = profile || {};
    const nameParts = splitNameParts(p.name);
    const dobIso = String(p.dob || "").slice(0, 10);
    const marital = p.marital || p.marital_status || "";
    const education = p.education || p.highest_qualification || "";
    const community = p.community || p.category || "";
    const income = p.annual_income !== undefined && p.annual_income !== null ? String(p.annual_income) : "";
    const familySize = p.familySize || p.family_members_count || "";
    const disabilityYesNo = p.disability && p.disability !== "None" && p.disability !== "No" ? "Yes" : "No";

    return [
      { key: "pan_number", value: p.pan_number, re: /(\bpan\b|permanent account)/i, skip: /(company|parent|guardian|father|mother|panchayat)/i },
      { key: "email", value: p.email, re: /(e mail|\bemail\b|mail id)/i },
      { key: "mobile", value: p.mobile, re: /(mobile|phone|contact no|cell|whatsapp|\btel\b)/i, skip: /(otp|landline|alt|emergency|father|mother)/i },
      { key: "dob", value: dobIso, re: /(date of birth|\bdob\b|birth date|bday)/i, skip: /(issue|expiry|start|end|marriage|death)/i, isDate: true },
      { key: "age", value: p.age ? String(p.age) : "", re: /(\bage\b|years old)/i, skip: /(village|language|percentage|average|stage|page|image|manage|storage)/i },
      { key: "gender", value: p.gender, re: /(\bgender\b|\bsex\b)/i },
      { key: "pincode", value: p.pincode, re: /(pin code|\bpincode\b|postal code|\bzip\b)/i },
      { key: "state", value: p.state || (p.district ? "Tamil Nadu" : ""), re: /(\bstate\b|state\/ut|province)/i, skip: /(marital|statement|status|estate)/i },
      { key: "country", value: p.country || "India", re: /(\bcountry\b|nationality)/i },
      { key: "district", value: p.district, re: /(\bdistrict\b|\bdist\b)/i },
      { key: "taluk", value: p.taluk, re: /(\btaluk\b|taluka|tehsil|block|sub district)/i },
      { key: "village_city", value: p.village_city, re: /(village|town|\bcity\b|locality|panchayat)/i },
      { key: "address", value: p.address, re: /(address|street|door no|house no|residential)/i, skip: /(email|ip address|mac|url)/i },
      { key: "annual_income", value: income, re: /(annual.*income|family.*income|\bincome\b)/i, skip: /(cert|certificate|tax)/i },
      { key: "occupation", value: p.occupation, re: /(occupation|profession|job|trade)/i },
      { key: "education", value: education, re: /(education|qualification|degree|class|standard)/i },
      { key: "school_college_name", value: p.school_college_name, re: /(school|college|institution|university)/i, skip: /name of/i },
      { key: "marital", value: marital, re: /(marital)/i },
      { key: "community", value: community, re: /(community|caste|\bcategory\b)/i, skip: /(ration|scheme|income|product|job)/i },
      { key: "ration_card_type", value: p.ration_card_type, re: /(ration card|card type)/i },
      { key: "urban_rural", value: p.urban_rural, re: /(urban|rural|area type|residence type)/i },
      { key: "familySize", value: familySize ? String(familySize) : "", re: /(family size|family members|no of members)/i },
      { key: "isFarmer", value: p.isFarmer || p.farmer_status, re: /(are you a farmer|is farmer|\bfarmer\b)/i },
      { key: "isStudent", value: p.isStudent || p.currently_studying, re: /(are you a student|currently studying|is student)/i },
      { key: "first_graduate", value: p.first_graduate, re: /(first graduate)/i },
      { key: "disability", value: p.disability ? disabilityYesNo : "", re: /(disability|differently abled|pwd)/i },
      { key: "first_name", value: nameParts.first, re: /(first name|given name|\bfname\b)/i, skip: /(father|mother|spouse|husband|wife|guardian)/i },
      { key: "last_name", value: nameParts.last, re: /(last name|surname|family name|\blname\b)/i, skip: /(father|mother|spouse|husband|wife|guardian)/i },
      {
        key: "name",
        value: nameParts.full,
        re: /(full name|applicant name|beneficiary name|candidate name|student name|farmer name|citizen name|person name|your name|name of applicant|name as per|\bname\b)/i,
        skip: NON_APPLICANT_NAME_SKIP,
      },
    ];
  }

  function matchByElementType(el, profile) {
    const p = profile || {};
    if (el.type === "email" && p.email) return { key: "email", value: p.email };
    if (el.type === "tel" && p.mobile) return { key: "mobile", value: p.mobile };
    if (el.type === "date" && p.dob) return { key: "dob", value: String(p.dob).slice(0, 10), isDate: true };
    return null;
  }

  function highlightField(el) {
    el.style.outline = "2px solid #1B7A4A";
    el.style.backgroundColor = "#E6F4ED";
    setTimeout(() => {
      el.style.outline = "";
      el.style.backgroundColor = "";
    }, 3000);
  }

  // Handle Google Forms split Day / Month / Year date sub-inputs
  function tryFillSplitDobInput(el, profile) {
    const dob = String(profile?.dob || "").slice(0, 10);
    const m = dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const listItem = el.closest('[role="listitem"]');
    if (!listItem) return false;
    const heading = normalizeText(safeText(listItem.querySelector('[role="heading"]'), 160));
    if (!/(date of birth|\bdob\b|birth date)/i.test(heading)) return false;

    const aria = normalizeText(el.getAttribute("aria-label") || el.placeholder || "");
    if (/\bday\b/i.test(aria)) {
      setNativeValue(el, m[3]);
      return true;
    }
    if (/\bmonth\b/i.test(aria)) {
      setNativeValue(el, m[2]);
      return true;
    }
    if (/\byear\b/i.test(aria)) {
      setNativeValue(el, m[1]);
      return true;
    }
    return false;
  }

  function fillNativeRadioButtons(profile, filledFields) {
    const matchers = buildMatchers(profile);
    const radios = Array.from(document.querySelectorAll('input[type="radio"]'));
    const handledGroups = new Set();

    for (const radio of radios) {
      if (!isElementVisible(radio)) continue;
      const groupKey = radio.name || radio.id;
      if (groupKey && handledGroups.has(groupKey)) continue;

      const groupLabelSig = getFieldSignature(radio, { includeAncestors: true });
      const matched = matchers.find(
        (m) => m.value && m.re.test(groupLabelSig) && (!m.skip || !m.skip.test(groupLabelSig))
      );
      if (!matched) continue;

      const aliases = getOptionAliases(matched.value, matched.key);
      const optionSig = normalizeText(
        `${radio.value || ""} ${radio.getAttribute("aria-label") || ""} ${safeText(radio.closest("label"), 80)}`
      );
      if (aliases.some((a) => optionSig === a || (a.length >= 2 && optionSig.includes(a)))) {
        radio.checked = true;
        radio.dispatchEvent(new Event("change", { bubbles: true }));
        radio.click();
        if (groupKey) handledGroups.add(groupKey);
        filledFields.push(matched.key);
      }
    }
  }

  // Handle Google Forms & ARIA radiogroup ([role="radiogroup"] -> [role="radio"])
  function fillAriaRadioGroups(profile, filledFields) {
    const matchers = buildMatchers(profile);
    const groups = Array.from(document.querySelectorAll('[role="radiogroup"]'));

    for (const group of groups) {
      if (!isElementVisible(group)) continue;
      const sig = getFieldSignature(group, { includeAncestors: true });
      if (!sig) continue;

      const matched = matchers.find((m) => m.value && m.re.test(sig) && (!m.skip || !m.skip.test(sig)));
      if (!matched) continue;

      const aliases = getOptionAliases(matched.value, matched.key);
      const radios = Array.from(group.querySelectorAll('[role="radio"]'));
      const targetRadio = radios.find((r) => {
        const val = normalizeText(r.getAttribute("data-value") || r.getAttribute("aria-label") || safeText(r, 80));
        return aliases.some((a) => val === a || (a.length >= 2 && val.includes(a)));
      });

      if (targetRadio) {
        if (targetRadio.getAttribute("aria-checked") !== "true") {
          targetRadio.click();
        }
        highlightField(targetRadio);
        filledFields.push(matched.key);
      }
    }
  }

  // Handle Google Forms & ARIA custom dropdowns ([role="listbox"] -> [role="option"])
  async function fillAriaListboxes(profile, filledFields) {
    const matchers = buildMatchers(profile);
    const listboxes = Array.from(document.querySelectorAll('[role="listbox"]'));

    for (const listbox of listboxes) {
      if (!isElementVisible(listbox)) continue;
      const sig = getFieldSignature(listbox, { includeAncestors: true });
      if (!sig) continue;

      const matched = matchers.find((m) => m.value && m.re.test(sig) && (!m.skip || !m.skip.test(sig)));
      if (!matched) continue;

      const aliases = getOptionAliases(matched.value, matched.key);
      const findOption = (root) => {
        const opts = Array.from(root.querySelectorAll('[role="option"]'));
        return opts.find((opt) => {
          const val = normalizeText(opt.getAttribute("data-value") || safeText(opt, 100));
          if (!val || val === "choose" || val === "select") return false;
          return aliases.some((a) => val === a || (a.length >= 2 && val.includes(a)));
        });
      };

      // Open dropdown menu so Google Forms renders interactive options
      listbox.click();
      await sleep(140);

      let optionEl = findOption(listbox) || findOption(document);
      if (optionEl) {
        optionEl.click();
        highlightField(listbox);
        filledFields.push(matched.key);
        await sleep(80);
      } else {
        // Close dropdown if nothing matched
        document.body.click();
      }
    }
  }

  async function fillDocument(profile) {
    if (!profile) return { filledCount: 0, fields: [], inspectedCount: 0 };
    const matchers = buildMatchers(profile);
    const elements = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([type="image"]):not([type="password"]):not([type="checkbox"]):not([type="radio"]), select, textarea'
      )
    );

    const filledFields = [];
    let inspectedCount = 0;

    for (const el of elements) {
      if (!isElementVisible(el)) continue;
      inspectedCount++;

      if (tryFillSplitDobInput(el, profile)) {
        highlightField(el);
        filledFields.push("dob");
        continue;
      }

      const sig = getFieldSignature(el);
      let matched = sig
        ? matchers.find((m) => m.value && m.re.test(sig) && (!m.skip || !m.skip.test(sig)))
        : null;

      if (!matched) {
        matched = matchByElementType(el, profile);
      }
      if (!matched || !matched.value) continue;

      let valueToSet = String(matched.value).trim();
      if (!valueToSet) continue;

      if (el.tagName === "SELECT") {
        const optionVal = matchSelectOption(el, valueToSet, matched.key);
        if (!optionVal) continue;
        setNativeValue(el, optionVal);
      } else {
        if (matched.isDate && el.type !== "date") {
          valueToSet = formatDobForTextInput(valueToSet);
        }
        setNativeValue(el, valueToSet);
      }

      highlightField(el);
      filledFields.push(matched.key);
    }

    fillNativeRadioButtons(profile, filledFields);
    fillAriaRadioGroups(profile, filledFields);
    await fillAriaListboxes(profile, filledFields);

    const totalAriaControls = document.querySelectorAll('[role="radiogroup"], [role="listbox"]').length;
    return {
      filledCount: filledFields.length,
      fields: Array.from(new Set(filledFields)),
      inspectedCount: inspectedCount + totalAriaControls,
    };
  }

  window.NalamConnectAutoFill = { version: 5, fillDocument, isElementVisible };
})();
