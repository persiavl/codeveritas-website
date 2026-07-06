const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", (req, res) => {
  const leads = db.prepare("SELECT * FROM leads ORDER BY datetime(created_at) DESC").all();
  res.json(leads);
});

router.post("/", (req, res) => {
  const { name, company, role, email, message, deployment_preference, status } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const info = db
    .prepare(
      `INSERT INTO leads (name, company, role, email, message, deployment_preference, source, status)
       VALUES (?, ?, ?, ?, ?, ?, 'manual', ?)`
    )
    .run(
      String(name).trim(),
      company || null,
      role || null,
      email || null,
      message || null,
      deployment_preference || null,
      status || "new"
    );

  res.status(201).json(db.prepare("SELECT * FROM leads WHERE id = ?").get(info.lastInsertRowid));
});

router.patch("/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Lead not found" });

  const fields = ["name", "company", "role", "email", "message", "deployment_preference", "status"];
  const updates = {};
  for (const f of fields) if (f in (req.body || {})) updates[f] = req.body[f];

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json(existing);

  db.prepare(`UPDATE leads SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(
    ...keys.map((k) => updates[k]),
    req.params.id
  );

  res.json(db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM leads WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Lead not found" });
  res.json({ ok: true });
});

module.exports = router;
