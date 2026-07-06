const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", (req, res) => {
  const contacts = db.prepare("SELECT * FROM contacts ORDER BY datetime(created_at) DESC").all();
  res.json(contacts);
});

router.post("/", (req, res) => {
  const { type, name, email, phone, company, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const info = db
    .prepare(
      `INSERT INTO contacts (type, name, email, phone, company, notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(type || "other", String(name).trim(), email || null, phone || null, company || null, notes || null);

  res.status(201).json(db.prepare("SELECT * FROM contacts WHERE id = ?").get(info.lastInsertRowid));
});

router.patch("/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM contacts WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Contact not found" });

  const fields = ["type", "name", "email", "phone", "company", "notes"];
  const updates = {};
  for (const f of fields) if (f in (req.body || {})) updates[f] = req.body[f];

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json(existing);

  db.prepare(`UPDATE contacts SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(
    ...keys.map((k) => updates[k]),
    req.params.id
  );

  res.json(db.prepare("SELECT * FROM contacts WHERE id = ?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM contacts WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Contact not found" });
  res.json({ ok: true });
});

module.exports = router;
