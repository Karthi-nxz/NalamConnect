import { useState, useRef, useEffect } from "react";
import { colors, styles } from "../constants";

const API = "http://localhost:3001/api";

const maskMobile = (m) =>
  m ? `+91-${m.slice(0, 3)}XXXXXXX${m.slice(-2)}` : "";

// ─── 6-box OTP Input ──────────────────────────────────────────────────────────
function OtpInput({ value, onChange, disabled }) {
  const digits = (value + "      ").slice(0, 6).split("");
  const refs = Array.from({ length: 6 }, () => useRef(null));

  const handleKey = (i, e) => {
    if (e.key === "Backspace") {
      const next = [...digits];
      next[i] = " ";
      onChange(next.join("").trimEnd());
      if (i > 0) setTimeout(() => refs[i - 1].current?.focus(), 0);
    } else if (/^\d$/.test(e.key)) {
      const next = [...digits];
      next[i] = e.key;
      onChange(next.join("").trimEnd());
      if (i < 5) setTimeout(() => refs[i + 1].current?.focus(), 0);
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    onChange(pasted);
    const focus = Math.min(pasted.length, 5);
    setTimeout(() => refs[focus].current?.focus(), 0);
    e.preventDefault();
  };

  return (
    <div style={{ display: "flex", gap: 10, justifyContent: "center", margin: "12px 0" }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={refs[i]}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d.trim()}
          readOnly
          disabled={disabled}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={handlePaste}
          onClick={() => refs[i].current?.focus()}
          style={{
            width: 46, height: 54,
            textAlign: "center", fontSize: 22, fontWeight: 700,
            borderRadius: 10,
            border: `2px solid ${d.trim() ? colors.saffron : colors.border}`,
            background: d.trim() ? colors.saffronLight : colors.white,
            color: colors.saffron, outline: "none",
            transition: "border-color 0.15s, background 0.15s",
            cursor: disabled ? "not-allowed" : "text",
          }}
        />
      ))}
    </div>
  );
}

// ─── Countdown ────────────────────────────────────────────────────────────────
function Countdown({ seconds, onExpire }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const id = setInterval(() => {
      setLeft((prev) => {
        if (prev <= 1) { clearInterval(id); onExpire(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [seconds]);
  const mins = String(Math.floor(left / 60)).padStart(2, "0");
  const secs = String(left % 60).padStart(2, "0");
  return (
    <span style={{ color: left < 30 ? colors.danger : colors.saffron, fontWeight: 600 }}>
      {mins}:{secs}
    </span>
  );
}

// ─── Step dots ────────────────────────────────────────────────────────────────
function StepDots({ step }) {
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 28 }}>
      {[1, 2, 3].map((s) => (
        <div key={s} style={{
          width: s === step ? 28 : 10, height: 10, borderRadius: 6,
          background: s <= step ? colors.saffron : colors.border,
          transition: "all 0.3s ease",
        }} />
      ))}
    </div>
  );
}

// ─── Main SignupPage ──────────────────────────────────────────────────────────
export default function SignupPage({ setPage }) {
  const [step, setStep] = useState(1);   // 1 = details, 2 = OTP, 3 = success
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [otpExpired, setOtpExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const clearError = () => setError("");

  // ── Step 1: collect name + mobile, send OTP ─────────────────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault();
    clearError();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^\d{10}$/.test(mobile)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, name: fullName.trim(), isSignup: true }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error); return; }
      setDevOtp(data.devOtp || "");
      setOtpExpired(false);
      setOtp("");
      setStep(2);
    } catch {
      setError("Could not reach the server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: verify OTP ──────────────────────────────────────────────────────
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    clearError();
    if (otp.replace(/\s/g, "").length !== 6) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, otp: otp.trim() }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error); return; }
      setStep(3);
      setTimeout(() => setPage("home"), 1800);
    } catch {
      setError("Could not reach the server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ──────────────────────────────────────────────────────────────
  const handleResend = async () => {
    clearError();
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, name: fullName.trim(), isSignup: true }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error); return; }
      setDevOtp(data.devOtp || "");
      setOtpExpired(false);
      setOtp("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  const ErrorBanner = () =>
    error ? (
      <div style={{
        background: colors.dangerLight, border: `1px solid ${colors.danger}`,
        borderRadius: 8, padding: "10px 14px", fontSize: 13,
        color: colors.danger, marginBottom: 16,
        display: "flex", alignItems: "center", gap: 8,
      }}>
        ⚠️ {error}
      </div>
    ) : null;

  const stepMeta = [
    null,
    { heading: "Create an Account", sub: "Sign up to discover welfare schemes tailored for you" },
    { heading: "Verify Your Number", sub: `OTP sent to ${maskMobile(mobile)}` },
    { heading: "Account Created!", sub: `Welcome to NalamConnect, ${fullName.split(" ")[0]} 🎉` },
  ];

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
        {[{ size:320,top:-80,left:-80 },{ size:200,bottom:40,right:-60 },{ size:120,top:"40%",left:"70%" }].map((c,i)=>(
          <div key={i} style={{
            position:"absolute", width:c.size, height:c.size, borderRadius:"50%",
            border:"2px solid rgba(255,255,255,0.3)",
            top:c.top, left:c.left, bottom:c.bottom, right:c.right,
            opacity:0.1, pointerEvents:"none",
          }}/>
        ))}
        <div style={{ textAlign:"center", maxWidth:380, position:"relative", zIndex:1 }}>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:28 }}>
            <div style={{ display:"flex", flexDirection:"column", width:56, height:36, borderRadius:4, overflow:"hidden", boxShadow:"0 4px 16px rgba(0,0,0,0.25)" }}>
              <div style={{ flex:1, background:"#FF9933" }}/>
              <div style={{ flex:1, background:"#fff", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <div style={{ width:10, height:10, borderRadius:"50%", border:"1.5px solid #000080" }}/>
              </div>
              <div style={{ flex:1, background:"#138808" }}/>
            </div>
          </div>
          <div style={{
            fontSize:42, fontWeight:900, letterSpacing:-1,
            background:"linear-gradient(90deg,#fff 60%,rgba(255,255,255,0.7) 100%)",
            WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", marginBottom:12,
          }}>NalamConnect</div>
          <p style={{ fontSize:15, opacity:0.9, lineHeight:1.7, marginBottom:8 }}>
            Join thousands who have found welfare schemes through NalamConnect
          </p>
          <p style={{ fontSize:13, opacity:0.65, fontStyle:"italic" }}>
            நலம் காப்போம் · நலன் பெறுவோம்
          </p>
          <div style={{ display:"flex", flexWrap:"wrap", gap:10, justifyContent:"center", marginTop:36 }}>
            {["✅ Free to use","📱 No password needed","🔒 OTP verified","🎯 Personalised schemes"].map(f=>(
              <span key={f} style={{
                background:"rgba(255,255,255,0.15)", border:"1px solid rgba(255,255,255,0.25)",
                borderRadius:20, padding:"6px 14px", fontSize:12, color:"rgba(255,255,255,0.9)",
              }}>{f}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:24, background:colors.surface }}>
        <div style={{ width:"100%", maxWidth:440, animation:"fadeSlideIn 0.4s ease" }}>
          <StepDots step={step} />

          <div style={{ marginBottom:28, textAlign:"center" }}>
            <h2 style={{ fontSize:26, fontWeight:800, color:colors.saffron, marginBottom:6 }}>
              {stepMeta[step].heading}
            </h2>
            <p style={{ color:colors.textSecondary, fontSize:14 }}>{stepMeta[step].sub}</p>
          </div>

          {/* ── Step 1: Name + Mobile ── */}
          {step === 1 && (
            <form onSubmit={handleSendOtp} style={{ ...styles.card, boxShadow:"0 4px 24px rgba(0,0,0,0.05)" }}>
              <ErrorBanner />

              <div style={styles.formGroup}>
                <label style={styles.label}>Full Name</label>
                <input
                  type="text"
                  className="auth-input"
                  style={styles.input}
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => { setFullName(e.target.value); clearError(); }}
                  required
                  autoFocus
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Mobile Number</label>
                <div style={{ position:"relative" }}>
                  <span style={{
                    position:"absolute", left:12, top:"50%", transform:"translateY(-50%)",
                    color:colors.textMuted, fontSize:14, fontWeight:600,
                    borderRight:`1px solid ${colors.border}`, paddingRight:10, lineHeight:1,
                  }}>🇮🇳 +91</span>
                  <input
                    type="tel"
                    className="auth-input"
                    inputMode="numeric"
                    maxLength={10}
                    style={{ ...styles.input, paddingLeft:72 }}
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => { setMobile(e.target.value.replace(/\D/g,"").slice(0,10)); clearError(); }}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="auth-btn"
                disabled={loading}
                style={{ ...styles.btnPrimary, width:"100%", marginTop:8, background:colors.saffron, transition:"opacity 0.15s, transform 0.15s", opacity:loading?0.7:1 }}
              >
                {loading ? "Sending OTP…" : "Get OTP →"}
              </button>
            </form>
          )}

          {/* ── Step 2: OTP ── */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp} style={{ ...styles.card, boxShadow:"0 4px 24px rgba(0,0,0,0.05)" }}>
              <ErrorBanner />

              {devOtp && (
                <div style={{
                  background:"#fffbe6", border:"1px dashed #e6b800",
                  borderRadius:8, padding:"10px 14px", fontSize:13,
                  color:"#856404", marginBottom:16, textAlign:"center",
                }}>
                  🧪 <b>Dev Mode OTP:</b>{" "}
                  <span
                    onClick={() => setOtp(devOtp)}
                    style={{ fontSize:20, fontWeight:800, letterSpacing:4, cursor:"pointer", color:colors.saffron }}
                    title="Click to auto-fill"
                  >{devOtp}</span>{" "}
                  <span style={{ fontSize:11 }}>(click to fill)</span>
                </div>
              )}

              <p style={{ fontSize:13, color:colors.textSecondary, textAlign:"center", marginBottom:4 }}>
                Enter the 6-digit code sent to{" "}
                <b style={{ color:colors.saffron }}>{maskMobile(mobile)}</b>
              </p>

              <OtpInput value={otp} onChange={setOtp} disabled={loading || otpExpired} />

              <div style={{ textAlign:"center", fontSize:13, color:colors.textSecondary, marginBottom:16 }}>
                {otpExpired
                  ? <span style={{ color:colors.danger }}>OTP expired.</span>
                  : <>Expires in <Countdown seconds={300} onExpire={() => setOtpExpired(true)} /></>
                }
              </div>

              <button
                type="submit"
                className="auth-btn"
                disabled={loading || otpExpired}
                style={{ ...styles.btnPrimary, width:"100%", background:colors.saffron, transition:"opacity 0.15s, transform 0.15s", opacity:loading||otpExpired?0.6:1 }}
              >
                {loading ? "Verifying…" : "Verify & Create Account →"}
              </button>

              <div style={{ textAlign:"center", marginTop:16, fontSize:13, color:colors.textSecondary }}>
                Didn't receive it?{" "}
                <span
                  onClick={!loading ? handleResend : undefined}
                  style={{ color:colors.saffron, fontWeight:600, cursor:loading?"not-allowed":"pointer" }}
                >
                  Resend OTP
                </span>
              </div>

              <div style={{ textAlign:"center", marginTop:10 }}>
                <span
                  onClick={() => { setStep(1); setError(""); setOtp(""); }}
                  style={{ fontSize:13, color:colors.textMuted, cursor:"pointer" }}
                >
                  ← Change details
                </span>
              </div>
            </form>
          )}

          {/* ── Step 3: Success ── */}
          {step === 3 && (
            <div style={{ ...styles.card, boxShadow:"0 4px 24px rgba(0,0,0,0.05)", textAlign:"center", padding:"40px 24px" }}>
              <div style={{ fontSize:64, animation:"successPop 0.5s ease forwards" }}>🎉</div>
              <h3 style={{ fontSize:22, fontWeight:800, color:colors.saffron, marginTop:16 }}>Account Created!</h3>
              <p style={{ color:colors.textSecondary, marginTop:8, fontSize:14 }}>Taking you to your dashboard…</p>
              <div style={{ height:4, background:colors.border, borderRadius:4, overflow:"hidden", marginTop:24 }}>
                <div style={{ height:"100%", background:colors.saffron, borderRadius:4, animation:"progressSlide 1.6s linear forwards" }}/>
              </div>
            </div>
          )}

          {step === 1 && (
            <p style={{ textAlign:"center", marginTop:24, color:colors.textSecondary, fontSize:14 }}>
              Already have an account?{" "}
              <span style={{ color:colors.saffron, fontWeight:600, cursor:"pointer" }} onClick={() => setPage("login")}>
                Log in
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
