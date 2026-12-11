const express = require("express");
const router = express.Router();
const db = require("../db/database");
const { BASE_CALENDAR_EVENTS } = require("../data/scheme-calendar");

function enrichEvent(ev) {
  const scheme = ev.scheme_id ? db.getSchemeById(ev.scheme_id) : null;
  return {
    ...ev,
    apply_url: scheme?.application_url || scheme?.official_url || ev.apply_url || null,
    official_url: scheme?.official_url || ev.apply_url || null,
    benefits_amount: scheme?.benefits_amount || null,
  };
}

function filterEvents(events, { eventType = "all", sector = "All", search = "" }) {
  const typeClean = String(eventType || "all").trim().toLowerCase();
  const sectorClean = String(sector || "All").trim().toLowerCase();
  const searchClean = String(search || "").trim().toLowerCase();

  return events.filter((ev) => {
    if (typeClean && typeClean !== "all" && ev.event_type !== typeClean) return false;
    if (sectorClean && sectorClean !== "all" && String(ev.sector || "").toLowerCase() !== sectorClean) {
      return false;
    }
    if (searchClean) {
      const hay = `${ev.scheme_name} ${ev.title} ${ev.notes} ${ev.sector}`.toLowerCase();
      if (!hay.includes(searchClean)) return false;
    }
    return true;
  });
}

router.get("/", (req, res) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const { eventType = "all", sector = "All", search = "" } = req.query;

    const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
    const todayIso = now.toISOString().slice(0, 10);

    const enrichedAll = BASE_CALENDAR_EVENTS.map(enrichEvent);
    const filteredAll = filterEvents(enrichedAll, { eventType, sector, search });

    const monthEvents = filteredAll
      .filter((ev) => ev.date.startsWith(monthPrefix) || (ev.end_date && ev.end_date.startsWith(monthPrefix)))
      .sort((a, b) => a.date.localeCompare(b.date));

    const upcoming = filteredAll
      .filter((ev) => (ev.end_date || ev.date) >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 15);

    const counts = {
      opening: monthEvents.filter((e) => e.event_type === "opening").length,
      closing: monthEvents.filter((e) => e.event_type === "closing").length,
      renewal: monthEvents.filter((e) => e.event_type === "renewal").length,
    };

    return res.json({
      success: true,
      year,
      month,
      today: todayIso,
      counts,
      events: monthEvents,
      upcoming,
    });
  } catch (err) {
    console.error("[Calendar] Failed to load calendar events:", err);
    return res.status(500).json({ success: false, error: "Failed to load scheme calendar." });
  }
});

module.exports = router;
