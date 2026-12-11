import { useState, useRef, useEffect, useCallback } from "react";
import { colors, styles } from "../constants";
import { sendChatMessage } from "../api/chat";
import { transcribeAudio } from "../api/voice";

// ─── Markdown renderer (lightweight, no library) ──────────────────────────────
function renderMarkdown(text) {
  const lines = text.split("\n");
  const elements = [];
  let key = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={key++} style={{ border: "none", borderTop: `1px solid ${colors.border}`, margin: "8px 0" }} />);
      i++;
      continue;
    }

    // Bullet list group
    if (/^[\-\*•] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[\-\*•] /.test(lines[i])) {
        items.push(lines[i].replace(/^[\-\*•] /, ""));
        i++;
      }
      elements.push(
        <ul key={key++} style={{ margin: "6px 0", paddingLeft: 18, listStyle: "disc" }}>
          {items.map((item, j) => (
            <li key={j} style={{ marginBottom: 2, lineHeight: 1.5 }}>{inlineMarkdown(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list group
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\. /, ""));
        i++;
      }
      elements.push(
        <ol key={key++} style={{ margin: "6px 0", paddingLeft: 20, listStyle: "decimal" }}>
          {items.map((item, j) => (
            <li key={j} style={{ marginBottom: 2, lineHeight: 1.5 }}>{inlineMarkdown(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Headings
    if (/^### /.test(line)) {
      elements.push(<h4 key={key++} style={{ margin: "8px 0 4px", fontSize: 13, fontWeight: 700, color: colors.indigo }}>{inlineMarkdown(line.slice(4))}</h4>);
      i++; continue;
    }
    if (/^## /.test(line)) {
      elements.push(<h3 key={key++} style={{ margin: "10px 0 4px", fontSize: 14, fontWeight: 700, color: colors.indigo }}>{inlineMarkdown(line.slice(3))}</h3>);
      i++; continue;
    }
    if (/^# /.test(line)) {
      elements.push(<h2 key={key++} style={{ margin: "12px 0 6px", fontSize: 15, fontWeight: 800, color: colors.indigo }}>{inlineMarkdown(line.slice(2))}</h2>);
      i++; continue;
    }

    // Blank line
    if (line.trim() === "") {
      elements.push(<div key={key++} style={{ height: 6 }} />);
      i++; continue;
    }

    // Normal paragraph
    elements.push(<p key={key++} style={{ margin: "2px 0", lineHeight: 1.6 }}>{inlineMarkdown(line)}</p>);
    i++;
  }

  return elements;
}

function inlineMarkdown(text) {
  // Bold + italic, bold, italic, inline code
  const parts = text.split(/(\*\*\*.+?\*\*\*|\*\*.+?\*\*|`.+?`)/g);
  return parts.map((part, i) => {
    if (/^\*\*\*.+\*\*\*$/.test(part)) return <strong key={i}><em>{part.slice(3, -3)}</em></strong>;
    if (/^\*\*.+\*\*$/.test(part))     return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^`.+`$/.test(part))           return <code key={i} style={{ background: "rgba(0,0,0,0.06)", borderRadius: 3, padding: "1px 4px", fontSize: "0.9em", fontFamily: "monospace" }}>{part.slice(1, -1)}</code>;
    return part;
  });
}

// ─── Typing indicator ─────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 4, padding: "12px 14px", alignItems: "center" }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{
          width: 7, height: 7, borderRadius: "50%",
          background: colors.indigoMid,
          animation: `typingBounce 1.2s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
    </div>
  );
}

// ─── Message bubble ───────────────────────────────────────────────────────────
function MessageBubble({ msg, isStreaming }) {
  const isBot = msg.role === "bot";
  const timeStr = msg.timestamp
    ? new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div style={{
      display: "flex",
      flexDirection: isBot ? "row" : "row-reverse",
      gap: 10,
      alignItems: "flex-end",
      maxWidth: "85%",
      alignSelf: isBot ? "flex-start" : "flex-end",
      animation: "fadeSlideIn 0.25s ease",
    }}>
      {/* Avatar */}
      {isBot && (
        <div style={{
          width: 30, height: 30, borderRadius: "50%",
          background: `linear-gradient(135deg, ${colors.saffron}, #FF8C42)`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, color: "#fff", fontWeight: 800, flexShrink: 0,
          boxShadow: "0 2px 6px rgba(255,107,0,0.3)",
        }}>N</div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 3, alignItems: isBot ? "flex-start" : "flex-end" }}>
        <div style={isBot ? chatStyles.bubbleBot : chatStyles.bubbleUser}>
          {isBot
            ? (isStreaming && msg.text === "" ? <TypingDots /> : renderMarkdown(msg.text))
            : <span style={{ lineHeight: 1.5 }}>{msg.text}</span>
          }
        </div>
        {timeStr && (
          <span style={{ fontSize: 10, color: colors.textMuted, marginTop: 1 }}>{timeStr}</span>
        )}
      </div>
    </div>
  );
}

// ─── Suggested chips ─────────────────────────────────────────────────────────────────
const QUICK_QUESTIONS = [
  "Which Tamil Nadu schemes am I eligible for?",
  "Documents for Kalaignar Magalir Urimai Thittam",
  "Explain Pudhumai Penn Scheme",
  "How to apply for Tamil Pudhalvan?",
  "Farmer welfare schemes in Tamil Nadu",
  "எனக்கு எந்த நலத்திட்டங்கள் கிடைக்கும்?",
];

// ─── Language options ─────────────────────────────────────────────────────────────────
const LANGUAGES = [
  { code: "தமிழ்",  label: "த" },
  { code: "English", label: "EN" },
];

const VOICE_MODES = [
  { code: "Auto", label: "Auto / Tanglish" },
  { code: "English", label: "English" },
  { code: "தமிழ்", label: "தமிழ்" },
];

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ─── Main ChatPage ────────────────────────────────────────────────────────────
export default function ChatPage({ profile }) {
  const [messages, setMessages] = useState([
    {
      role: "bot",
      timestamp: Date.now(),
      text: `வணக்கம்! 🙏 I'm your **NalamConnect AI Assistant** for Tamil Nadu Government Welfare Schemes.

I can help you:
- **Discover** Tamil Nadu welfare schemes you qualify for
- **Understand** eligibility criteria in simple language (Tamil or English)
- **Know** exactly which documents you need
- **Guide** you through the application process step-by-step

${profile?.name ? `Welcome, **${profile.name}**! ` : ""}What would you like to know? / என்ன தெரிந்துகொள்ள விரும்புகிறீர்கள்?`,
    },
  ]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("தமிழ்");
  const [voiceMode, setVoiceMode] = useState("Auto");
  // voiceState: "idle" | "listening" | "processing" | "recognized" | "error"
  const [voiceState, setVoiceState] = useState("idle");
  const [voiceError, setVoiceError] = useState("");
  const [interimText, setInterimText] = useState("");
  const [recordingSec, setRecordingSec] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesBoxRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const cancelledRef = useRef(false);
  const speechResultRef = useRef("");
  const speechInterimRef = useRef("");
  const speechFallbackUsedRef = useRef(false);

  // Auto-scroll to bottom
  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Show/hide scroll button
  const handleScroll = () => {
    const box = messagesBoxRef.current;
    if (!box) return;
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    setShowScrollBtn(!atBottom);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + "px";
  }, [input]);

  const stopTimersAndStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  // Cleanup active voice resources on unmount
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      try { recognitionRef.current?.abort(); } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      stopTimersAndStreams();
    };
  }, [stopTimersAndStreams]);

  const applyRecognizedText = useCallback((recognized) => {
    const clean = (recognized || "").trim();
    if (!clean) {
      setVoiceState("error");
      setVoiceError("No speech detected. Please speak clearly into your microphone and try again.");
      return;
    }
    setInput((prev) => {
      const existing = prev.trim();
      return existing ? `${existing} ${clean}` : clean;
    });
    setVoiceState("recognized");
    setVoiceError("");
    setInterimText("");
    setTimeout(() => textareaRef.current?.focus(), 50);
  }, []);

  const startMediaRecorder = useCallback(async (modeForStt) => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceState("error");
      setVoiceError("Audio recording is not supported in this browser. Please use Chrome, Edge, or Firefox, or type your question.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const supportedMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t));
      const mediaRecorder = supportedMime ? new MediaRecorder(stream, { mimeType: supportedMime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = () => {
        stopTimersAndStreams();
        setVoiceState("error");
        setVoiceError("Microphone recording error occurred. Please check your microphone and try again.");
      };

      mediaRecorder.onstop = async () => {
        stopTimersAndStreams();
        const blobType = mediaRecorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: blobType });
        audioChunksRef.current = [];
        mediaRecorderRef.current = null;

        if (cancelledRef.current) {
          setVoiceState("idle");
          setInterimText("");
          return;
        }

        if (!audioBlob.size || audioBlob.size < 250) {
          setVoiceState("error");
          setVoiceError("No speech captured. Please hold or speak clearly before stopping.");
          return;
        }

        setVoiceState("processing");
        setVoiceError("");
        setInterimText("");

        try {
          const result = await transcribeAudio(audioBlob, modeForStt);
          if (result.noSpeech || !result.text) {
            setVoiceState("error");
            setVoiceError(result.message || "No speech detected. Please speak clearly and try again.");
            return;
          }
          applyRecognizedText(result.text);
        } catch (err) {
          console.error("Transcription failed:", err);
          setVoiceState("error");
          setVoiceError(err.message || "Speech recognition failed. Please check your connection and try again.");
        }
      };

      setRecordingSec(0);
      setInterimText("");
      setVoiceError("");
      setVoiceState("listening");
      mediaRecorder.start(250);
      timerRef.current = setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch (error) {
      stopTimersAndStreams();
      setVoiceState("error");
      if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
        setVoiceError("Microphone permission denied. Please allow microphone access in your browser settings and try again.");
      } else if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
        setVoiceError("No microphone detected. Please connect a microphone and try again.");
      } else {
        setVoiceError(error?.message || "Unable to access microphone. Please check browser permissions.");
      }
    }
  }, [applyRecognizedText, stopTimersAndStreams]);

  const startWebSpeech = useCallback((SpeechRecognitionCtor, mode) => {
    try {
      const recognition = new SpeechRecognitionCtor();
      recognitionRef.current = recognition;
      speechResultRef.current = "";
      speechInterimRef.current = "";
      speechFallbackUsedRef.current = false;

      recognition.lang = mode === "தமிழ்" ? "ta-IN" : "en-IN";
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setRecordingSec(0);
        setInterimText("");
        setVoiceError("");
        setVoiceState("listening");
        timerRef.current = setInterval(() => {
          setRecordingSec((s) => s + 1);
        }, 1000);
      };

      recognition.onresult = (event) => {
        let finalStr = "";
        let interimStr = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalStr += (finalStr ? " " : "") + piece.trim();
          } else {
            interimStr += (interimStr ? " " : "") + piece.trim();
          }
        }
        speechResultRef.current = finalStr;
        speechInterimRef.current = interimStr;
        setInterimText([finalStr, interimStr].filter(Boolean).join(" "));
      };

      recognition.onerror = (event) => {
        if (cancelledRef.current) return;
        const code = event?.error;
        // Fallback seamlessly to MediaRecorder + backend STT if browser Speech API fails on network/service
        if ((code === "network" || code === "service-not-allowed" || code === "language-not-supported") && !speechFallbackUsedRef.current) {
          speechFallbackUsedRef.current = true;
          try { recognition.abort(); } catch {}
          recognitionRef.current = null;
          if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
          startMediaRecorder(mode);
          return;
        }

        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        recognitionRef.current = null;

        if (code === "not-allowed" || code === "permission-denied") {
          setVoiceState("error");
          setVoiceError("Microphone permission denied. Please allow microphone access in your browser settings and try again.");
        } else if (code === "audio-capture") {
          setVoiceState("error");
          setVoiceError("No microphone found or microphone is busy. Please check your device.");
        } else if (code === "no-speech") {
          const captured = (speechResultRef.current || speechInterimRef.current).trim();
          if (captured) {
            applyRecognizedText(captured);
          } else {
            setVoiceState("error");
            setVoiceError("No speech detected. Please speak clearly into your microphone and try again.");
          }
        } else if (code !== "aborted") {
          setVoiceState("error");
          setVoiceError(`Voice recognition error (${code || "unknown"}). Please try again.`);
        }
      };

      recognition.onend = () => {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        recognitionRef.current = null;
        if (speechFallbackUsedRef.current) return;

        if (cancelledRef.current) {
          setVoiceState("idle");
          setInterimText("");
          return;
        }

        const captured = [speechResultRef.current, speechInterimRef.current].filter(Boolean).join(" ").trim();
        setVoiceState((currentState) => {
          if (currentState === "error") return currentState;
          if (captured) {
            applyRecognizedText(captured);
            return "recognized";
          }
          setVoiceError("No speech detected. Please speak clearly into your microphone and try again.");
          return "error";
        });
      };

      recognition.start();
    } catch {
      startMediaRecorder(mode);
    }
  }, [applyRecognizedText, startMediaRecorder]);

  const startRecording = () => {
    if (isStreaming || voiceState === "listening" || voiceState === "processing") return;
    cancelledRef.current = false;
    setVoiceError("");
    setInterimText("");

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    // Auto / Tanglish uses MediaRecorder + backend Gemini STT so mixed Tamil+English is handled natively.
    // Pure English or Tamil uses Web Speech API when available for live streaming captions, with backend fallback.
    if (voiceMode !== "Auto" && SpeechRecognitionCtor) {
      startWebSpeech(SpeechRecognitionCtor, voiceMode);
    } else {
      startMediaRecorder(voiceMode);
    }
  };

  const stopRecording = () => {
    if (voiceState !== "listening") return;
    cancelledRef.current = false;
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    setInterimText("");
    setVoiceError("");
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    stopTimersAndStreams();
    setVoiceState("idle");
  };

  const sendMessage = async (text) => {
    const userText = (text || input).trim();
    if (!userText || isStreaming || voiceState === "listening" || voiceState === "processing") return;

    setInput("");
    if (voiceState === "recognized" || voiceState === "error") {
      setVoiceState("idle");
      setVoiceError("");
    }
    const userMsg = { role: "user", text: userText, timestamp: Date.now() };
    const botMsg  = { role: "bot",  text: "",        timestamp: Date.now() };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setIsStreaming(true);

    const history = [...messages, userMsg];

    abortRef.current = await sendChatMessage(
      history,
      profile || {},
      language,
      // onChunk — append streamed delta to last message
      (chunk) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            text: updated[updated.length - 1].text + chunk,
          };
          return updated;
        });
      },
      // onDone
      () => { setIsStreaming(false); },
      // onError
      (errMsg) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            text: `⚠️ ${errMsg}`,
            isError: true,
          };
          return updated;
        });
        setIsStreaming(false);
      }
    );
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const stopStreaming = () => {
    if (abortRef.current) abortRef.current();
    setIsStreaming(false);
  };

  return (
    <>
      {/* Keyframe animations injected once */}
      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.5; }
        }
        @keyframes micPulse {
          0%   { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
          70%  { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div style={styles.page}>
        {/* ── Header row ── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
          <div>
            <h2 style={{ ...styles.sectionTitle, margin: 0 }}>AI Scheme Assistant</h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: colors.textMuted }}>
              Powered by Claude · Responses are informational only
            </p>
          </div>

          {/* Language & Voice Mode pills */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: colors.textMuted, marginRight: 2 }}>Reply:</span>
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  title={l.code}
                  onClick={() => setLanguage(l.code)}
                  style={{
                    padding: "5px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600,
                    cursor: "pointer", transition: "all 0.15s",
                    border: `1.5px solid ${language === l.code ? colors.saffron : colors.border}`,
                    background: language === l.code ? colors.saffronLight : colors.white,
                    color: language === l.code ? colors.saffron : colors.textSecondary,
                  }}
                >{l.label}</button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: colors.textMuted, marginRight: 2 }}>🎙 Voice:</span>
              {VOICE_MODES.map((vm) => (
                <button
                  key={vm.code}
                  type="button"
                  disabled={voiceState === "listening" || voiceState === "processing"}
                  onClick={() => setVoiceMode(vm.code)}
                  style={{
                    padding: "5px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
                    cursor: (voiceState === "listening" || voiceState === "processing") ? "not-allowed" : "pointer",
                    transition: "all 0.15s",
                    border: `1.5px solid ${voiceMode === vm.code ? colors.indigo : colors.border}`,
                    background: voiceMode === vm.code ? colors.indigoLight : colors.white,
                    color: voiceMode === vm.code ? colors.indigo : colors.textSecondary,
                  }}
                >{vm.label}</button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Quick question chips ── */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          {QUICK_QUESTIONS.map((q) => (
            <button key={q}
              onClick={() => { if (!isStreaming) sendMessage(q); }}
              disabled={isStreaming}
              style={{
                padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 500,
                cursor: isStreaming ? "not-allowed" : "pointer",
                border: `1px solid ${colors.indigoMid}`,
                background: colors.indigoLight, color: colors.indigo,
                opacity: isStreaming ? 0.5 : 1,
                transition: "all 0.15s",
              }}
            >{q}</button>
          ))}
        </div>

        {/* ── Chat container ── */}
        <div style={chatStyles.container}>
          {/* Header */}
          <div style={chatStyles.header}>
            <div style={chatStyles.headerAvatar}>
              <span style={{ fontSize: 18 }}>🤖</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 15, letterSpacing: 0.2 }}>
                Nalam Connect Assistant
              </div>
              <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 11, marginTop: 1 }}>
                {isStreaming
                  ? <span style={{ animation: "pulse 1.2s ease infinite" }}>✦ Thinking…</span>
                  : "Tamil & English · Tamil Nadu Welfare Schemes"}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{
                width: 8, height: 8, borderRadius: "50%",
                background: isStreaming ? colors.saffron : "#4ADE80",
                animation: isStreaming ? "pulse 1s ease infinite" : "none",
              }} />
              <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>
                {isStreaming ? "Generating" : "Online"}
              </span>
            </div>
          </div>

          {/* Messages area */}
          <div
            ref={messagesBoxRef}
            onScroll={handleScroll}
            style={chatStyles.messagesArea}
          >
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                msg={msg}
                isStreaming={isStreaming && i === messages.length - 1 && msg.role === "bot"}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Scroll-to-bottom button */}
          {showScrollBtn && (
            <button
              onClick={() => scrollToBottom()}
              style={{
                position: "absolute", bottom: 90, right: 20,
                width: 36, height: 36, borderRadius: "50%",
                background: colors.indigo, color: "#fff",
                border: "none", cursor: "pointer", fontSize: 16,
                boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
                transition: "all 0.2s",
              }}
            >↓</button>
          )}

          {/* Voice status banner */}
          {voiceState !== "idle" && (
            <div style={{
              padding: "8px 16px",
              borderTop: `1px solid ${colors.border}`,
              background:
                voiceState === "error" ? colors.dangerLight :
                voiceState === "recognized" ? colors.greenLight :
                voiceState === "listening" ? "#FEF2F2" : colors.indigoLight,
              color:
                voiceState === "error" ? colors.danger :
                voiceState === "recognized" ? colors.green :
                voiceState === "listening" ? "#B91C1C" : colors.indigo,
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}>
              <div style={{ flex: 1 }}>
                {voiceState === "listening" && (
                  <span>
                    🔴 Listening ({voiceMode === "Auto" ? "English / தமிழ் / Tanglish" : voiceMode}) · {formatDuration(recordingSec)}
                    {interimText ? ` — “${interimText}”` : " — Speak clearly now, click ◼ when done"}
                  </span>
                )}
                {voiceState === "processing" && (
                  <span>⏳ Converting your speech to text…</span>
                )}
                {voiceState === "recognized" && (
                  <span>✓ Voice recognized. Review or edit your question below, then click Send.</span>
                )}
                {voiceState === "error" && (
                  <span>⚠️ {voiceError}</span>
                )}
              </div>
              {voiceState === "listening" ? (
                <button
                  type="button"
                  onClick={cancelRecording}
                  style={{
                    background: "transparent",
                    border: "1px solid #FCA5A5",
                    color: "#B91C1C",
                    borderRadius: 6,
                    padding: "2px 8px",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              ) : (voiceState === "recognized" || voiceState === "error") && (
                <button
                  type="button"
                  onClick={() => { setVoiceState("idle"); setVoiceError(""); }}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "inherit",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  aria-label="Dismiss voice status"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {/* Input area */}
          <div style={chatStyles.inputArea}>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (voiceState === "error") {
                  setVoiceState("idle");
                  setVoiceError("");
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                isStreaming ? "Waiting for response…"
                : voiceState === "processing" ? "Converting speech to text…"
                : voiceState === "listening" ? "Listening… speak into your microphone"
                : "Ask about Tamil Nadu welfare schemes · தமிழில் கேளுங்கள்…"
              }
              disabled={isStreaming || voiceState === "processing" || voiceState === "listening"}
              rows={1}
              style={{
                ...chatStyles.textarea,
                opacity: (isStreaming || voiceState === "processing" || voiceState === "listening") ? 0.6 : 1,
                cursor: (isStreaming || voiceState === "processing" || voiceState === "listening") ? "not-allowed" : "text",
                color: colors.textPrimary,
                background: colors.white,
              }}
            />
            {isStreaming ? (
              <button onClick={stopStreaming} style={chatStyles.stopBtn} title="Stop generating">
                ◼
              </button>
            ) : voiceState === "listening" ? (
              <button
                type="button"
                onClick={stopRecording}
                style={{ ...chatStyles.stopBtn, background: "#EF4444", animation: "micPulse 1.3s infinite" }}
                title="Stop listening and transcribe"
                aria-label="Stop recording"
              >
                ◼
              </button>
            ) : voiceState === "processing" ? (
               <div style={{ ...chatStyles.sendBtn, background: colors.indigo, cursor: "wait" }} title="Converting speech to text">
                 <div style={{ width: 16, height: 16, border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
               </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startRecording}
                  style={{
                    ...chatStyles.sendBtn,
                    background: voiceState === "error" ? colors.dangerLight : "transparent",
                    color: voiceState === "error" ? colors.danger : colors.indigo,
                    boxShadow: "none",
                    border: `1.5px solid ${voiceState === "error" ? colors.danger : colors.indigo}`,
                  }}
                  title="Voice input (English, தமிழ், or Tanglish)"
                  aria-label="Start voice input"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" x2="12" y1="19" y2="22"/>
                  </svg>
                </button>
                <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim()}
                style={{
                  ...chatStyles.sendBtn,
                  opacity: input.trim() ? 1 : 0.4,
                  cursor: input.trim() ? "pointer" : "not-allowed",
                }}
                title="Send message"
                aria-label="Send message"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
              </>
            )}
          </div>

          <div style={{ padding: "6px 16px 10px", textAlign: "center" }}>
            <span style={{ fontSize: 10, color: colors.textMuted }}>
              AI responses are for guidance only. Always verify with official government portals.
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Local chat-specific styles ───────────────────────────────────────────────
const chatStyles = {
  container: {
    background: colors.white,
    border: `1px solid ${colors.border}`,
    borderRadius: 20,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    height: 580,
    boxShadow: "0 4px 24px rgba(26,60,122,0.08)",
    position: "relative",
  },
  header: {
    background: `linear-gradient(135deg, ${colors.indigo} 0%, #2A5298 100%)`,
    padding: "14px 20px",
    display: "flex",
    alignItems: "center",
    gap: 14,
    flexShrink: 0,
  },
  headerAvatar: {
    width: 40, height: 40, borderRadius: "50%",
    background: "rgba(255,255,255,0.15)",
    backdropFilter: "blur(4px)",
    border: "1.5px solid rgba(255,255,255,0.25)",
    display: "flex", alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },
  messagesArea: {
    flex: 1,
    overflowY: "auto",
    padding: "20px 20px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    background: "#FAFBFF",
    scrollBehavior: "smooth",
  },
  bubbleBot: {
    background: colors.white,
    border: `1px solid ${colors.border}`,
    color: colors.textPrimary,
    padding: "10px 14px",
    borderRadius: "4px 16px 16px 16px",
    fontSize: 13.5,
    lineHeight: 1.55,
    maxWidth: 480,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  },
  bubbleUser: {
    background: `linear-gradient(135deg, ${colors.saffron}, #FF8C42)`,
    color: "#fff",
    padding: "10px 14px",
    borderRadius: "16px 4px 16px 16px",
    fontSize: 13.5,
    lineHeight: 1.55,
    maxWidth: 400,
    boxShadow: "0 2px 8px rgba(255,107,0,0.25)",
  },
  inputArea: {
    display: "flex",
    alignItems: "flex-end",
    borderTop: `1px solid ${colors.border}`,
    padding: "10px 14px",
    gap: 10,
    background: colors.white,
    flexShrink: 0,
  },
  textarea: {
    flex: 1,
    border: `1.5px solid ${colors.border}`,
    borderRadius: 16,
    padding: "10px 16px",
    fontSize: 14,
    outline: "none",
    resize: "none",
    fontFamily: "inherit",
    lineHeight: 1.5,
    maxHeight: 120,
    overflowY: "auto",
    transition: "border-color 0.15s, box-shadow 0.15s",
    color: colors.textPrimary,
    background: colors.white,
    WebkitAppearance: "none",
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: "50%",
    background: `linear-gradient(135deg, ${colors.saffron}, #FF8C42)`,
    border: "none",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "#fff", flexShrink: 0,
    boxShadow: "0 2px 8px rgba(255,107,0,0.3)",
    transition: "all 0.2s",
  },
  stopBtn: {
    width: 42, height: 42, borderRadius: "50%",
    background: "#EF4444",
    border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "#fff", fontSize: 14, flexShrink: 0,
    boxShadow: "0 2px 8px rgba(239,68,68,0.3)",
    transition: "all 0.2s",
  },
};
