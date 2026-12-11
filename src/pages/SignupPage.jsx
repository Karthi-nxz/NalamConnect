import { useState, useEffect } from "react";
import { colors, styles } from "../constants";
import { sendOtp, verifyOtp, saveAuthSession } from "../api/auth-api";
import {
  maskMobile,
  validateMobileByCountry,
  MobileNumberField,
  OtpInput,
  Countdown,
  StepDots,
  AuthBanners,
} from "../components/AuthShared";

export default function SignupPage({ setPage, onAuthSuccess }) {
  const [step, setStep] = useState(1); // 1 = details, 2 = OTP, 3 = success
  const [fullName, setFullName] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpExpired, setOtpExpired] = useState(false);
  const [expirySeconds, setExpirySeconds] = useState(300);
  const [expiryResetKey, setExpiryResetKey] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const clearMessages = () => {
    setError("");
    setSuccessMsg("");
  };

  // ── Step 1: Collect name + mobile, send OTP ─────────────────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault();
    clearMessages();

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }

    const validationError = validateMobileByCountry(mobile, countryCode);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const { ok, data } = await sendOtp({
        countryCode,
        mobile,
        name: fullName.trim(),
        isSignup: true,
      });
      if (!ok || !data.success) {
        if (data?.retryAfterSeconds) {
          setResendCooldown(data.retryAfterSeconds);
        }
        setError(data?.error || "Failed to generate OTP.");
        return;
      }

      setOtpExpired(false);
      setOtp("");
      setExpirySeconds(data.expiresInSeconds || 300);
      setExpiryResetKey((k) => k + 1);
      setResendCooldown(data.cooldownSeconds ?? 60);
      setSuccessMsg(data.message || "Development OTP generated. Check the backend terminal.");
      setStep(2);
    } catch {
      setError("Could not reach the server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Verify OTP ──────────────────────────────────────────────────────
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    clearMessages();

    const cleanOtp = otp.replace(/\s/g, "");
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const { ok, data } = await verifyOtp({
        countryCode,
        mobile,
        otp: cleanOtp,
        name: fullName.trim(),
      });
      if (!ok || !data.success) {
        setError(data?.error || "OTP verification failed.");
        return;
      }

      saveAuthSession({ token: data.token, user: data.user });
      setSuccessMsg("Account verified successfully.");
      setStep(3);

      setTimeout(() => {
        if (onAuthSuccess) {
          onAuthSuccess(data);
        } else {
          setPage("home");
        }
      }, 1200);
    } catch {
      setError("Could not reach the server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ──────────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (loading || resendCooldown > 0) return;
    clearMessages();
    setLoading(true);
    try {
      const { ok, data } = await sendOtp({
        countryCode,
        mobile,
        name: fullName.trim(),
        isSignup: true,
      });
      if (!ok || !data.success) {
        if (data?.retryAfterSeconds) {
          setResendCooldown(data.retryAfterSeconds);
        }
        setError(data?.error || "Unable to resend OTP.");
        return;
      }

      setOtpExpired(false);
      setOtp("");
      setExpirySeconds(data.expiresInSeconds || 300);
      setExpiryResetKey((k) => k + 1);
      setResendCooldown(data.cooldownSeconds ?? 60);
      setSuccessMsg("A new development OTP was printed in the backend terminal.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  const stepMeta = [
    null,
    { heading: "Create an Account", sub: "Sign up to discover welfare schemes tailored for you" },
    { heading: "Verify Your Number", sub: `Development OTP active for ${maskMobile(mobile, countryCode)}` },
    { heading: "Account Created!", sub: `Welcome to NalamConnect, ${fullName.trim().split(" ")[0] || "User"} 🎉` },
  ];

  const cooldownText = `${String(Math.floor(resendCooldown / 60)).padStart(2, "0")}:${String(resendCooldown % 60).padStart(2, "0")}`;

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <style>{`
        @keyframes fadeSlideIn { from { opacity:0; transform:translateY(16px) } to { opacity:1; transform:translateY(0) } }
        @keyframes successPop  { 0%{transform:scale(0.6);opacity:0} 60%{transform:scale(1.15)} 100%{transform:scale(1);opacity:1} }
        @keyframes progressSlide { from{width:0%} to{width:100%} }
        @media (max-width: 768px) { .branding-panel { display: none !important; } }
        .auth-input:focus { border-color: ${colors.saffron} !important; box-shadow: 0 0 0 3px ${colors.saffronLight}; }
        .auth-btn:hover:not(:disabled) { opacity: 0.88; transform: translateY(-1px); }
        .auth-btn:active:not(:disabled) { transform: translateY(0); }
      `}</style>

      {/* Left branding */}
      <div className="branding-panel" style={{
        flex: 1,
        background: `linear-gradient(140deg, #FF6B00 0%, #E05500 50%, #C44B00 100%)`,
        color: "#fff", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", padding: 48,
        position: "relative", overflow: "hidden",
      }}>
        {[{ size: 320, top: -80, left: -80 }, { size: 200, bottom: 40, right: -60 }, { size: 120, top: "40%", left: "70%" }].map((c, i) => (
          <div key={i} style={{
            position: "absolute", width: c.size, height: c.size, borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.3)",
            top: c.top, left: c.left, bottom: c.bottom, right: c.right,
            opacity: 0.1, pointerEvents: "none",
          }} />
        ))}
        <div style={{ textAlign: "center", maxWidth: 380, position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 28 }}>
            <div style={{ display: "flex", flexDirection: "column", width: 56, height: 36, borderRadius: 4, overflow: "hidden", boxShadow: "0 4px 16px rgba(0,0,0,0.25)" }}>
              <div style={{ flex: 1, background: "#FF9933" }} />
              <div style={{ flex: 1, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", border: "1.5px solid #000080" }} />
              </div>
              <div style={{ flex: 1, background: "#138808" }} />
            </div>
          </div>
          <div style={{
            fontSize: 42, fontWeight: 900, letterSpacing: -1,
            background: "linear-gradient(90deg,#fff 60%,rgba(255,255,255,0.7) 100%)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 12,
          }}>NalamConnect</div>
          <p style={{ fontSize: 15, opacity: 0.9, lineHeight: 1.7, marginBottom: 8 }}>
            Join thousands who have found welfare schemes through NalamConnect
          </p>
          <p style={{ fontSize: 13, opacity: 0.65, fontStyle: "italic" }}>
            நலம் காப்போம் · நலன் பெறுவோம்
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 36 }}>
            {["✅ Free to use", "📱 No password needed", "🔒 OTP verified", "🎯 Personalised schemes"].map((f) => (
              <span key={f} style={{
                background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)",
                borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "rgba(255,255,255,0.9)",
              }}>{f}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: colors.surface }}>
        <div style={{ width: "100%", maxWidth: 440, animation: "fadeSlideIn 0.4s ease" }}>
          <StepDots step={step} />

          <div style={{ marginBottom: 28, textAlign: "center" }}>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: colors.saffron, marginBottom: 6 }}>
              {stepMeta[step].heading}
            </h2>
            <p style={{ color: colors.textSecondary, fontSize: 14 }}>{stepMeta[step].sub}</p>
          </div>

          {/* ── Step 1: Name + Mobile ── */}
          {step === 1 && (
            <form onSubmit={handleSendOtp} style={{ ...styles.card, boxShadow: "0 4px 24px rgba(0,0,0,0.05)" }}>
              <AuthBanners error={error} success={successMsg} />

              <div style={styles.formGroup}>
                <label style={styles.label}>Full Name</label>
                <input
                  type="text"
                  className="auth-input"
                  style={styles.input}
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => { setFullName(e.target.value); clearMessages(); }}
                  required
                  autoFocus
                />
              </div>

              <MobileNumberField
                countryCode={countryCode}
                onCountryCodeChange={(code) => { setCountryCode(code); clearMessages(); }}
                mobile={mobile}
                onMobileChange={(val) => { setMobile(val); clearMessages(); }}
              />

              <button
                type="submit"
                className="auth-btn"
                disabled={loading}
                style={{ ...styles.btnPrimary, width: "100%", marginTop: 8, background: colors.saffron, transition: "opacity 0.15s, transform 0.15s", opacity: loading ? 0.7 : 1 }}
              >
                {loading ? "Sending OTP…" : "Send OTP →"}
              </button>

              <p style={{ fontSize: 11, color: colors.textMuted, textAlign: "center", marginTop: 14 }}>
                Development mode: OTP is printed in the backend terminal for testing.
              </p>
            </form>
          )}

          {/* ── Step 2: OTP ── */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp} style={{ ...styles.card, boxShadow: "0 4px 24px rgba(0,0,0,0.05)" }}>
              <AuthBanners error={error} success={successMsg} />

              <p style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center", marginBottom: 4 }}>
                Enter the 6-digit development OTP printed in the backend terminal for{" "}
                <b style={{ color: colors.saffron }}>{maskMobile(mobile, countryCode)}</b>
              </p>

              <OtpInput
                value={otp}
                onChange={(val) => { setOtp(val); setError(""); }}
                disabled={loading || otpExpired}
                accentColor={colors.saffron}
                accentBg={colors.saffronLight}
              />

              <div style={{ textAlign: "center", fontSize: 13, color: colors.textSecondary, marginBottom: 16 }}>
                {otpExpired
                  ? <span style={{ color: colors.danger, fontWeight: 600 }}>OTP expired. Please request a new OTP.</span>
                  : <>Expires in <Countdown seconds={expirySeconds} resetKey={expiryResetKey} onExpire={() => setOtpExpired(true)} color={colors.saffron} /></>
                }
              </div>

              <button
                type="submit"
                className="auth-btn"
                disabled={loading || otpExpired}
                style={{ ...styles.btnPrimary, width: "100%", background: colors.saffron, transition: "opacity 0.15s, transform 0.15s", opacity: loading || otpExpired ? 0.6 : 1 }}
              >
                {loading ? "Verifying…" : "Verify & Create Account →"}
              </button>

              <div style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: colors.textSecondary }}>
                Didn't see the OTP?{" "}
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading || resendCooldown > 0}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: loading || resendCooldown > 0 ? colors.textMuted : colors.saffron,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: loading || resendCooldown > 0 ? "not-allowed" : "pointer",
                  }}
                >
                  {resendCooldown > 0 ? `Resend OTP in ${cooldownText}` : "Resend OTP"}
                </button>
              </div>

              <div style={{ textAlign: "center", marginTop: 10 }}>
                <span
                  onClick={() => { setStep(1); clearMessages(); setOtp(""); }}
                  style={{ fontSize: 13, color: colors.textMuted, cursor: "pointer" }}
                >
                  ← Change details
                </span>
              </div>
            </form>
          )}

          {/* ── Step 3: Success ── */}
          {step === 3 && (
            <div style={{ ...styles.card, boxShadow: "0 4px 24px rgba(0,0,0,0.05)", textAlign: "center", padding: "40px 24px" }}>
              <div style={{ fontSize: 64, animation: "successPop 0.5s ease forwards" }}>🎉</div>
              <h3 style={{ fontSize: 22, fontWeight: 800, color: colors.saffron, marginTop: 16 }}>Account Created!</h3>
              <p style={{ color: colors.textSecondary, marginTop: 8, fontSize: 14 }}>Taking you to your dashboard…</p>
              <div style={{ height: 4, background: colors.border, borderRadius: 4, overflow: "hidden", marginTop: 24 }}>
                <div style={{ height: "100%", background: colors.saffron, borderRadius: 4, animation: "progressSlide 1.2s linear forwards" }} />
              </div>
            </div>
          )}

          {step === 1 && (
            <p style={{ textAlign: "center", marginTop: 24, color: colors.textSecondary, fontSize: 14 }}>
              Already have an account?{" "}
              <span style={{ color: colors.saffron, fontWeight: 600, cursor: "pointer" }} onClick={() => setPage("login")}>
                Log in
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
