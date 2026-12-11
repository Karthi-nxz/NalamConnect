import { useState, useEffect } from "react";
import { colors, styles, SECTORS } from "../constants";
import { fetchSchemeCalendar } from "../api/calendar-api";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EVENT_TYPE_META = {
  opening: { label: "Application Opening", short: "Open", icon: "🟢", color: colors.green, bg: colors.greenLight },
  closing: { label: "Closing Date", short: "Closes", icon: "🔴", color: colors.danger, bg: colors.dangerLight },
  renewal: { label: "Renewal / e-KYC Period", short: "Renewal", icon: "🟠", color: colors.saffron, bg: colors.saffronLight },
};

function formatHumanDate(iso) {
  if (!iso) return "";
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function getDaysDiff(fromIso, toIso) {
  const a = new Date(`${fromIso}T00:00:00`);
  const b = new Date(`${toIso}T00:00:00`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function downloadIcsReminder(ev) {
  const dateCompact = ev.date.replace(/-/g, "");
  const nextDay = new Date(`${ev.date}T00:00:00`);
  nextDay.setDate(nextDay.getDate() + 1);
  const nextCompact = nextDay.toISOString().slice(0, 10).replace(/-/g, "");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NalamConnect//Scheme Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${ev.id}@nalamconnect`,
    `DTSTART;VALUE=DATE:${dateCompact}`,
    `DTEND;VALUE=DATE:${nextCompact}`,
    `SUMMARY:${ev.scheme_name} - ${ev.title}`,
    `DESCRIPTION:${ev.notes || ""}${ev.apply_url ? ` Apply: ${ev.apply_url}` : ""}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function CalendarPage({ setPage, accessibilityMode = false }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [eventType, setEventType] = useState("all");
  const [sector, setSector] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(null);
  const [events, setEvents] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [counts, setCounts] = useState({ opening: 0, closing: 0, renewal: 0 });
  const [todayIso, setTodayIso] = useState(now.toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    fetchSchemeCalendar({ year, month, eventType, sector, search })
      .then((data) => {
        if (cancelled) return;
        setEvents(data.events || []);
        setUpcoming(data.upcoming || []);
        setCounts(data.counts || { opening: 0, closing: 0, renewal: 0 });
        if (data.today) setTodayIso(data.today);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load scheme calendar.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [year, month, eventType, sector, search]);

  const prevMonth = () => {
    setSelectedDate(null);
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    setSelectedDate(null);
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const d = new Date();
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setSelectedDate(null);
  };

  // Build calendar grid cells
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayEvents = events.filter((ev) => ev.date === iso || ev.end_date === iso);
    cells.push({ day, iso, dayEvents });
  }

  const displayedList = selectedDate
    ? events.filter((ev) => ev.date === selectedDate || ev.end_date === selectedDate)
    : events.length > 0
    ? events
    : upcoming;

  return (
    <div style={{ ...styles.page, maxWidth: 1120 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 18 }}>
        <div>
          <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>
            Important Scheme Dates &amp; Deadlines
          </span>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: colors.indigo, margin: "8px 0 4px" }}>
            📅 Scheme Application Calendar
          </h1>
          <p style={{ fontSize: 14, color: colors.textSecondary, margin: 0 }}>
            Track upcoming application openings, closing deadlines, and renewal / e-KYC verification windows across Tamil Nadu &amp; Central schemes.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span style={styles.schemeBadge(colors.green, colors.greenLight)}>🟢 {counts.opening} Opening</span>
          <span style={styles.schemeBadge(colors.danger, colors.dangerLight)}>🔴 {counts.closing} Closing</span>
          <span style={styles.schemeBadge(colors.saffron, colors.saffronLight)}>🟠 {counts.renewal} Renewal</span>
        </div>
      </div>

      {/* Filters */}
      <div style={{ ...styles.card, padding: "14px 18px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {[
            { id: "all", label: "All Dates", icon: "📅" },
            { id: "opening", label: "Application Openings", icon: "🟢" },
            { id: "closing", label: "Closing Dates", icon: "🔴" },
            { id: "renewal", label: "Renewal Periods", icon: "🟠" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={eventType === t.id}
              onClick={() => setEventType(t.id)}
              style={{
                ...styles.langPill(eventType === t.id),
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span aria-hidden="true">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 12 }}>
          <select
            style={styles.select}
            aria-label="Filter calendar by sector"
            value={sector}
            onChange={(e) => setSector(e.target.value)}
          >
            {SECTORS.map((s) => (
              <option key={s} value={s}>
                {s === "All" ? "All Sectors" : s}
              </option>
            ))}
          </select>

          <input
            type="text"
            style={styles.input}
            aria-label="Search scheme dates"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by scheme name or deadline (e.g. Scholarship, PM-KISAN, Pension, Housing)..."
          />
        </div>
      </div>

      {error && (
        <div style={{ ...styles.card, borderColor: colors.danger, color: colors.danger, fontSize: 13 }}>
          ⚠️ {error}
        </div>
      )}

      {/* Calendar Grid + Event List */}
      <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 20, alignItems: "start" }}>
        {/* Left: Monthly Calendar */}
        <div style={{ ...styles.card, padding: 18, marginBottom: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <button
              type="button"
              aria-label="Previous month"
              onClick={prevMonth}
              style={{
                ...styles.btnSecondary,
                background: colors.indigoLight,
                color: colors.indigo,
                border: `1px solid ${colors.indigoMid}`,
                padding: "6px 12px",
                fontSize: 13,
              }}
            >
              ‹ Prev
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: colors.indigo }}>
                {MONTH_NAMES[month - 1]} {year}
              </h2>
              <button
                type="button"
                onClick={goToday}
                style={{
                  background: colors.saffronLight,
                  color: colors.saffron,
                  border: `1px solid ${colors.saffronMid}`,
                  borderRadius: 14,
                  padding: "3px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Today
              </button>
            </div>

            <button
              type="button"
              aria-label="Next month"
              onClick={nextMonth}
              style={{
                ...styles.btnSecondary,
                background: colors.indigoLight,
                color: colors.indigo,
                border: `1px solid ${colors.indigoMid}`,
                padding: "6px 12px",
                fontSize: 13,
              }}
            >
              Next ›
            </button>
          </div>

          {/* Weekday Headers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 6 }}>
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                style={{
                  textAlign: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  color: colors.textMuted,
                  padding: "4px 0",
                }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Date Cells */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} style={{ minHeight: 74, borderRadius: 8, background: "#f8f7f4" }} />;
              }
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;
              const hasEvents = cell.dayEvents.length > 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(isSelected ? null : cell.iso)}
                  aria-label={`${formatHumanDate(cell.iso)}: ${cell.dayEvents.length} scheme event(s)`}
                  aria-pressed={isSelected}
                  style={{
                    minHeight: 74,
                    padding: "6px 5px",
                    borderRadius: 8,
                    border: isSelected
                      ? `2px solid ${colors.indigo}`
                      : isToday
                      ? `2px solid ${colors.saffron}`
                      : `1px solid ${colors.border}`,
                    background: isSelected
                      ? colors.indigoLight
                      : hasEvents
                      ? colors.white
                      : "#fcfbf9",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    justifyContent: "space-between",
                    textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{
                      fontSize: 12,
                      fontWeight: isToday || isSelected ? 800 : 600,
                      color: isToday ? colors.saffron : colors.textPrimary,
                    }}>
                      {cell.day}
                    </span>
                    {isToday && (
                      <span style={{ fontSize: 9, fontWeight: 800, color: colors.saffron }}>TODAY</span>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 4 }}>
                    {cell.dayEvents.slice(0, 2).map((ev) => {
                      const meta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.opening;
                      return (
                        <div
                          key={ev.id}
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: meta.color,
                            background: meta.bg,
                            borderRadius: 4,
                            padding: "2px 4px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={`${meta.label}: ${ev.scheme_name}`}
                        >
                          {meta.short}: {ev.scheme_name.split(" ")[0]}
                        </div>
                      );
                    })}
                    {cell.dayEvents.length > 2 && (
                      <div style={{ fontSize: 10, color: colors.indigo, fontWeight: 700 }}>
                        +{cell.dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Event Details & Upcoming Deadlines */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: colors.indigo }}>
              {selectedDate
                ? `Events on ${formatHumanDate(selectedDate)}`
                : events.length > 0
                ? `${MONTH_NAMES[month - 1]} ${year} Schedule (${events.length})`
                : `Upcoming Scheme Dates (${upcoming.length})`}
            </h3>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: colors.indigo,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Show Full Month
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ ...styles.card, textAlign: "center", color: colors.textMuted }}>
              Loading scheme calendar…
            </div>
          ) : displayedList.length === 0 ? (
            <div style={{ ...styles.card, textAlign: "center", padding: "32px 18px", color: colors.textMuted }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>📅</div>
              <div style={{ fontWeight: 700, color: colors.indigo, marginBottom: 4 }}>No scheme dates for this selection</div>
              <div style={{ fontSize: 13 }}>Try another month, clear filters, or check upcoming months.</div>
            </div>
          ) : (
            displayedList.map((ev) => {
              const meta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.opening;
              const daysLeft = getDaysDiff(todayIso, ev.end_date || ev.date);

              return (
                <div
                  key={ev.id}
                  style={{
                    ...styles.card,
                    padding: "14px 16px",
                    marginBottom: 12,
                    borderLeft: `4px solid ${meta.color}`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                    <span style={styles.schemeBadge(meta.color, meta.bg)}>
                      {meta.icon} {meta.label}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: colors.textSecondary }}>
                      {formatHumanDate(ev.date)}
                      {ev.end_date ? ` – ${formatHumanDate(ev.end_date)}` : ""}
                    </span>
                  </div>

                  <div style={{ fontSize: 15, fontWeight: 700, color: colors.indigo, marginBottom: 2 }}>
                    {ev.scheme_name}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: colors.textPrimary, marginBottom: 6 }}>
                    {ev.title}
                  </div>

                  <p style={{
                    fontSize: accessibilityMode ? 15 : 13,
                    color: colors.textSecondary,
                    margin: "0 0 10px",
                    lineHeight: 1.5,
                  }}>
                    {ev.notes}
                  </p>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>{ev.sector}</span>
                      {daysLeft >= 0 && daysLeft <= 30 && (
                        <span style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: daysLeft <= 7 ? colors.danger : colors.saffron,
                        }}>
                          {daysLeft === 0 ? "Due Today" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}
                        </span>
                      )}
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => downloadIcsReminder(ev)}
                        style={{
                          ...styles.btnSecondary,
                          background: colors.white,
                          color: colors.indigo,
                          border: `1px solid ${colors.indigoMid}`,
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                      >
                        🔔 Add Reminder
                      </button>
                      {ev.apply_url && (
                        <a
                          href={ev.apply_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            ...styles.btnPrimary,
                            textDecoration: "none",
                            padding: "5px 12px",
                            fontSize: 12,
                          }}
                        >
                          Apply / Form ↗
                        </a>
                      )}
                      {setPage && (
                        <button
                          type="button"
                          onClick={() => setPage("schemes")}
                          style={{
                            ...styles.btnSecondary,
                            background: colors.indigoLight,
                            color: colors.indigo,
                            border: `1px solid ${colors.indigoMid}`,
                            padding: "5px 10px",
                            fontSize: 12,
                          }}
                        >
                          Checklist →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
