const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", (req, res) => {
  const rows = db.prepare("SELECT * FROM running_costs ORDER BY name ASC").all();
  res.json(rows);
});

router.post("/", (req, res) => {
  const { name, amount, currency, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const info = db
    .prepare(`INSERT INTO running_costs (name, amount, currency, notes) VALUES (?, ?, ?, ?)`)
    .run(String(name).trim(), Number(amount) || 0, currency || "EUR", notes || null);

  res.status(201).json(db.prepare("SELECT * FROM running_costs WHERE id = ?").get(info.lastInsertRowid));
});

router.patch("/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM running_costs WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Running cost not found" });

  const fields = ["name", "amount", "currency", "notes"];
  const updates = {};
  for (const f of fields) if (f in (req.body || {})) updates[f] = req.body[f];
  if ("amount" in updates) updates.amount = Number(updates.amount) || 0;

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json(existing);

  db.prepare(
    `UPDATE running_costs SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ?`
  ).run(...keys.map((k) => updates[k]), req.params.id);

  res.json(db.prepare("SELECT * FROM running_costs WHERE id = ?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM running_costs WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Running cost not found" });
  res.json({ ok: true });
});

module.exports = router;
