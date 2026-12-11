import { useRef, useEffect, useState } from "react";
import { colors, styles } from "../constants";

export const COUNTRY_CODES = [
  { code: "+91", label: "🇮🇳 +91" },
  { code: "+1", label: "🇺🇸 +1" },
  { code: "+44", label: "🇬🇧 +44" },
  { code: "+65", label: "🇸🇬 +65" },
  { code: "+971", label: "🇦🇪 +971" },
  { code: "+60", label: "🇲🇾 +60" },
];

export function maskMobile(mobile, countryCode = "+91") {
  if (!mobile) return "";
  if (mobile.length < 5) return `${countryCode}-${mobile}`;
  const maskedLen = Math.max(mobile.length - 5, 2);
  return `${countryCode}-${mobile.slice(0, 3)}${"X".repeat(maskedLen)}${mobile.slice(-2)}`;
}

export function validateMobileByCountry(mobile, countryCode = "+91") {
  const clean = String(mobile || "").replace(/\D/g, "");
  if (countryCode === "+91") {
    if (!/^\d{10}$/.test(clean)) {
      return "Please enter a valid 10-digit mobile number.";
    }
    return null;
  }
  if (!/^\d{7,15}$/.test(clean)) {
    return "Please enter a valid mobile number (7 to 15 digits).";
  }
  return null;
}

export function MobileNumberField({ countryCode, onCountryCodeChange, mobile, onMobileChange, autoFocus = false }) {
  const maxDigits = countryCode === "+91" ? 10 : 15;

  return (
    <div style={styles.formGroup}>
      <label style={styles.label}>Mobile Number</label>
      <div style={{ display: "flex", gap: 8 }}>
        <select
          aria-label="Country code"
          className="auth-input"
          value={countryCode}
          onChange={(e) => onCountryCodeChange(e.target.value)}
          style={{
            ...styles.select,
            width: 112,
            flexShrink: 0,
            fontWeight: 600,
            padding: "10px 8px",
          }}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <input
          type="tel"
          className="auth-input"
          inputMode="numeric"
          maxLength={maxDigits}
          style={{ ...styles.input, flex: 1 }}
          placeholder={countryCode === "+91" ? "10-digit mobile number" : "Mobile number"}
          value={mobile}
          onChange={(e) => onMobileChange(e.target.value.replace(/\D/g, "").slice(0, maxDigits))}
          required
          autoFocus={autoFocus}
        />
      </div>
    </div>
  );
}

export function OtpInput({ value, onChange, disabled, accentColor = colors.indigo, accentBg = colors.indigoLight }) {
  const digits = (value + "      ").slice(0, 6).split("");
  const inputRefs = useRef([]);

  const handleDigitChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = " ";
      onChange(next.join("").replace(/\s+$/g, ""));
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      onChange(pasted);
      const focusIdx = Math.min(pasted.length, 5);
      setTimeout(() => inputRefs.current[focusIdx]?.focus(), 0);
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next.join("").replace(/\s+$/g, ""));
    if (index < 5) {
      setTimeout(() => inputRefs.current[index + 1]?.focus(), 0);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (digits[index].trim()) {
        const next = [...digits];
        next[index] = " ";
        onChange(next.join("").replace(/\s+$/g, ""));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = " ";
        onChange(next.join("").replace(/\s+$/g, ""));
        setTimeout(() => inputRefs.current[index - 1]?.focus(), 0);
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    setTimeout(() => inputRefs.current[focusIdx]?.focus(), 0);
    e.preventDefault();
  };

  return (
    <div style={{ display: "flex", gap: 10, justifyContent: "center", margin: "12px 0", flexWrap: "wrap" }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { inputRefs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`OTP digit ${i + 1}`}
          maxLength={6}
          value={d.trim()}
          disabled={disabled}
          onChange={(e) => handleDigitChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          style={{
            width: 46,
            height: 54,
            textAlign: "center",
            fontSize: 22,
            fontWeight: 700,
            borderRadius: 10,
            border: `2px solid ${d.trim() ? accentColor : colors.border}`,
            background: d.trim() ? accentBg : colors.white,
            color: accentColor,
            outline: "none",
            transition: "border-color 0.15s, background 0.15s",
            cursor: disabled ? "not-allowed" : "text",
          }}
        />
      ))}
    </div>
  );
}

export function Countdown({ seconds, resetKey, onExpire, color = colors.indigo }) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    setLeft(seconds);
    if (seconds <= 0) return;

    const id = setInterval(() => {
      setLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          if (onExpire) onExpire();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [seconds, resetKey]);

  const mins = String(Math.floor(left / 60)).padStart(2, "0");
  const secs = String(left % 60).padStart(2, "0");

  return (
    <span style={{ color: left < 30 ? colors.danger : color, fontWeight: 600 }}>
      {mins}:{secs}
    </span>
  );
}

export function StepDots({ step }) {
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 28 }}>
      {[1, 2, 3].map((s) => (
        <div
          key={s}
          style={{
            width: s === step ? 28 : 10,
            height: 10,
            borderRadius: 6,
            background: s <= step ? colors.saffron : colors.border,
            transition: "all 0.3s ease",
          }}
        />
      ))}
    </div>
  );
}

export function AuthBanners({ error, success }) {
  return (
    <>
      {error && (
        <div
          role="alert"
          style={{
            background: colors.dangerLight,
            border: `1px solid ${colors.danger}`,
            borderRadius: 8,
            padding: "10px 14px",
            fontSize: 13,
            color: colors.danger,
            marginBottom: 16,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          ⚠️ {error}
        </div>
      )}
      {success && (
        <div
          role="status"
          style={{
            background: colors.greenLight,
            border: `1px solid ${colors.green}`,
            borderRadius: 8,
            padding: "10px 14px",
            fontSize: 13,
            color: colors.green,
            marginBottom: 16,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          ✅ {success}
        </div>
      )}
    </>
  );
}
