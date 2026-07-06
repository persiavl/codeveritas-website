const express = require("express");
const db = require("../db");

const router = express.Router();

const VALID_STATUSES = ["unpaid", "partial", "paid"];

function normalizeAmountPaid(price, paymentStatus, amountPaid) {
  const p = Number(price) || 0;
  if (paymentStatus === "paid") return p;
  if (paymentStatus === "unpaid") return 0;
  // partial
  let a = Number(amountPaid) || 0;
  if (a < 0) a = 0;
  if (a > p) a = p;
  return a;
}

router.get("/", (req, res) => {
  const projects = db.prepare("SELECT * FROM projects ORDER BY datetime(created_at) DESC").all();
  res.json(projects);
});

router.get("/:id", (req, res) => {
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id);
  if (!project) return res.status(404).json({ error: "Project not found" });
  res.json(project);
});

router.get("/:id/tickets", (req, res) => {
  const tickets = db
    .prepare("SELECT * FROM tickets WHERE project_id = ? ORDER BY status ASC, order_index ASC")
    .all(req.params.id)
    .map((row) => ({ ...row, labels: row.labels ? JSON.parse(row.labels) : [] }));
  res.json(tickets);
});

router.post("/", (req, res) => {
  const { name, client_name, price, currency, payment_status, amount_paid, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Project name is required" });
  }

  const status = VALID_STATUSES.includes(payment_status) ? payment_status : "unpaid";
  const finalAmountPaid = normalizeAmountPaid(price, status, amount_paid);

  const info = db
    .prepare(
      `INSERT INTO projects (name, client_name, price, currency, payment_status, amount_paid, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      client_name || null,
      Number(price) || 0,
      currency || "EUR",
      status,
      finalAmountPaid,
      notes || null
    );

  res.status(201).json(db.prepare("SELECT * FROM projects WHERE id = ?").get(info.lastInsertRowid));
});

router.patch("/:id", (req, res) => {
  const existing = db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Project not found" });

  const price = "price" in (req.body || {}) ? Number(req.body.price) || 0 : existing.price;
  const status =
    "payment_status" in (req.body || {}) && VALID_STATUSES.includes(req.body.payment_status)
      ? req.body.payment_status
      : existing.payment_status;
  const amountPaidInput = "amount_paid" in (req.body || {}) ? req.body.amount_paid : existing.amount_paid;
  const finalAmountPaid = normalizeAmountPaid(price, status, amountPaidInput);

  const updates = {
    name: "name" in (req.body || {}) ? String(req.body.name).trim() : existing.name,
    client_name: "client_name" in (req.body || {}) ? req.body.client_name : existing.client_name,
    price,
    currency: "currency" in (req.body || {}) ? req.body.currency : existing.currency,
    payment_status: status,
    amount_paid: finalAmountPaid,
    notes: "notes" in (req.body || {}) ? req.body.notes : existing.notes,
    updated_at: new Date().toISOString().replace("T", " ").slice(0, 19),
  };

  db.prepare(
    `UPDATE projects SET name = ?, client_name = ?, price = ?, currency = ?, payment_status = ?,
     amount_paid = ?, notes = ?, updated_at = ? WHERE id = ?`
  ).run(
    updates.name,
    updates.client_name,
    updates.price,
    updates.currency,
    updates.payment_status,
    updates.amount_paid,
    updates.notes,
    updates.updated_at,
    req.params.id
  );

  res.json(db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM projects WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Project not found" });
  res.json({ ok: true });
});

module.exports = router;
