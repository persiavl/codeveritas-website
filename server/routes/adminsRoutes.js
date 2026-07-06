const express = require("express");
const db = require("../db");
const { hashPassword } = require("../auth");

const router = express.Router();

router.get("/", (req, res) => {
  const admins = db.prepare("SELECT id, username, created_at FROM admins ORDER BY id ASC").all();
  res.json(admins);
});

router.post("/", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !String(username).trim() || !password || String(password).length < 8) {
    return res.status(400).json({ error: "Username and a password (min 8 chars) are required" });
  }

  const existing = db.prepare("SELECT id FROM admins WHERE username = ?").get(username);
  if (existing) return res.status(409).json({ error: "That username is already taken" });

  const info = db
    .prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)")
    .run(String(username).trim(), hashPassword(password));

  res.status(201).json(
    db.prepare("SELECT id, username, created_at FROM admins WHERE id = ?").get(info.lastInsertRowid)
  );
});

router.delete("/:id", (req, res) => {
  const count = db.prepare("SELECT COUNT(*) AS n FROM admins").get().n;
  if (count <= 1) {
    return res.status(400).json({ error: "Cannot delete the last remaining admin account" });
  }

  const info = db.prepare("DELETE FROM admins WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Admin not found" });

  if (req.session.adminId === Number(req.params.id)) {
    req.session.destroy(() => {});
  }

  res.json({ ok: true });
});

module.exports = router;
