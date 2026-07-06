const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", (req, res) => {
  const rows = db
    .prepare("SELECT * FROM potential_projects ORDER BY datetime(created_at) DESC")
    .all();
  res.json(rows);
});

router.post("/", (req, res) => {
  const { name, client_name, potential_price, currency, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Project name is required" });
  }

  const info = db
    .prepare(
      `INSERT INTO potential_projects (name, client_name, potential_price, currency, notes)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(String(name).trim(), client_name || null, Number(potential_price) || 0, currency || "EUR", notes || null);

  res.status(201).json(db.prepare("SELECT * FROM potential_projects WHERE id = ?").get(info.lastInsertRowid));
});

router.patch("/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM potential_projects WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Potential project not found" });

  const fields = ["name", "client_name", "potential_price", "currency", "notes"];
  const updates = {};
  for (const f of fields) if (f in (req.body || {})) updates[f] = req.body[f];
  if ("potential_price" in updates) updates.potential_price = Number(updates.potential_price) || 0;

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json(existing);

  db.prepare(
    `UPDATE potential_projects SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`
  ).run(...keys.map((k) => updates[k]), req.params.id);

  res.json(db.prepare("SELECT * FROM potential_projects WHERE id = ?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM potential_projects WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Potential project not found" });
  res.json({ ok: true });
});

// Convenience: promote a potential project into a real (current) project once it's won.
router.post("/:id/convert", (req, res) => {
  const existing = db.prepare("SELECT * FROM potential_projects WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Potential project not found" });

  const info = db
    .prepare(
      `INSERT INTO projects (name, client_name, price, currency, payment_status, amount_paid, notes)
       VALUES (?, ?, ?, ?, 'unpaid', 0, ?)`
    )
    .run(existing.name, existing.client_name, existing.potential_price, existing.currency, existing.notes);

  db.prepare("DELETE FROM potential_projects WHERE id = ?").run(req.params.id);

  res.status(201).json(db.prepare("SELECT * FROM projects WHERE id = ?").get(info.lastInsertRowid));
});

module.exports = router;
