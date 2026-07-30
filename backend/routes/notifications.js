const express = require("express");
const router = express.Router();
const db = require("../db/database");

// GET /api/notifications
router.get("/", (req, res) => {
  try {
    const unreadOnly = req.query.unread === "true";
    const notifications = db.getNotifications(unreadOnly);
    const unreadCount = db.getDb().prepare("SELECT COUNT(*) as count FROM notifications WHERE is_read = 0").get().count;
    res.json({ success: true, data: notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/notifications/:id/read
router.put("/:id/read", (req, res) => {
  try {
    db.markNotificationRead(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/notifications/read-all
router.put("/read-all", (req, res) => {
  try {
    db.markAllNotificationsRead();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
