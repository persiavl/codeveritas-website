import type { Ticket, TicketComment, TicketPriority, TicketStatus } from "../types.ts";

const express = require("express");
const db = require("../db");

const router = express.Router();

const VALID_STATUSES: TicketStatus[] = ["planned", "open", "in_progress", "blocked", "completed"];
const VALID_PRIORITIES: TicketPriority[] = ["low", "medium", "high", "urgent"];

function serializeTicket(row: any) {
  return { ...row, labels: row.labels ? JSON.parse(row.labels) : [] };
}

function nextTicketNumber(): number {
  const row = db.prepare("SELECT next_number FROM ticket_counter WHERE id = 1").get() as {
    next_number: number;
  };
  db.prepare("UPDATE ticket_counter SET next_number = next_number + 1 WHERE id = 1").run();
  return row.next_number;
}

router.post("/", (req: any, res: any) => {
  const { project_id, title, description, priority, status, due_date, assignee_id, labels, estimated_hours } =
    req.body || {};

  if (!project_id) return res.status(400).json({ error: "project_id is required" });
  if (!title || !String(title).trim()) return res.status(400).json({ error: "Title is required" });

  const finalStatus: TicketStatus = VALID_STATUSES.includes(status) ? status : "planned";
  const finalPriority: TicketPriority = VALID_PRIORITIES.includes(priority) ? priority : "medium";

  const maxOrder = db
    .prepare("SELECT COALESCE(MAX(order_index), -1) AS maxOrder FROM tickets WHERE project_id = ? AND status = ?")
    .get(project_id, finalStatus) as { maxOrder: number };

  const info = db
    .prepare(
      `INSERT INTO tickets
       (ticket_number, project_id, title, description, status, priority, assignee_id, labels, due_date, estimated_hours, order_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nextTicketNumber(),
      project_id,
      String(title).trim(),
      description || null,
      finalStatus,
      finalPriority,
      assignee_id || null,
      Array.isArray(labels) ? JSON.stringify(labels) : null,
      due_date || null,
      estimated_hours != null ? Number(estimated_hours) : null,
      maxOrder.maxOrder + 1
    );

  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(info.lastInsertRowid) as Ticket;
  res.status(201).json(serializeTicket(ticket));
});

router.get("/:id", (req: any, res: any) => {
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) as Ticket | undefined;
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });
  res.json(serializeTicket(ticket));
});

router.patch("/:id", (req: any, res: any) => {
  const existing = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) as Ticket | undefined;
  if (!existing) return res.status(404).json({ error: "Ticket not found" });

  const body = req.body || {};
  const fields = [
    "title",
    "description",
    "status",
    "priority",
    "assignee_id",
    "due_date",
    "estimated_hours",
    "spent_hours",
    "order_index",
  ];
  const updates: Record<string, unknown> = {};
  for (const f of fields) if (f in body) updates[f] = body[f];

  if ("status" in updates && !VALID_STATUSES.includes(updates.status as TicketStatus)) delete updates.status;
  if ("priority" in updates && !VALID_PRIORITIES.includes(updates.priority as TicketPriority)) delete updates.priority;
  if ("labels" in body) updates.labels = Array.isArray(body.labels) ? JSON.stringify(body.labels) : null;

  // Changing status without an explicit order_index (e.g. via the editor
  // form rather than a drag) — place it at the end of its new column
  // instead of leaving a stale order_index from its old column.
  if (updates.status && updates.status !== existing.status && !("order_index" in updates)) {
    const maxOrder = db
      .prepare("SELECT COALESCE(MAX(order_index), -1) AS maxOrder FROM tickets WHERE project_id = ? AND status = ?")
      .get(existing.project_id, updates.status) as { maxOrder: number };
    updates.order_index = maxOrder.maxOrder + 1;
  }

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json(serializeTicket(existing));

  db.prepare(
    `UPDATE tickets SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ?`
  ).run(...keys.map((k) => updates[k]), req.params.id);

  const updated = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) as Ticket;
  res.json(serializeTicket(updated));
});

// Drag-and-drop endpoint: sets the moved ticket's status, then rewrites
// order_index sequentially for the destination column's full new order.
// Handles both cross-column moves and same-column reorders with one call.
router.patch("/:id/move", (req: any, res: any) => {
  const existing = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) as Ticket | undefined;
  if (!existing) return res.status(404).json({ error: "Ticket not found" });

  const { status, orderedIds } = req.body || {};
  if (!VALID_STATUSES.includes(status)) return res.status(400).json({ error: "Invalid status" });
  if (!Array.isArray(orderedIds)) return res.status(400).json({ error: "orderedIds must be an array" });

  db.prepare("UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    req.params.id
  );

  const reorder = db.prepare("UPDATE tickets SET order_index = ? WHERE id = ?");
  orderedIds.forEach((id: number, index: number) => reorder.run(index, id));

  const updated = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) as Ticket;
  res.json(serializeTicket(updated));
});

router.delete("/:id", (req: any, res: any) => {
  db.prepare("DELETE FROM ticket_comments WHERE ticket_id = ?").run(req.params.id);
  const info = db.prepare("DELETE FROM tickets WHERE id = ?").run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "Ticket not found" });
  res.json({ ok: true });
});

router.get("/:id/comments", (req: any, res: any) => {
  const comments = db
    .prepare("SELECT * FROM ticket_comments WHERE ticket_id = ? ORDER BY datetime(created_at) ASC")
    .all(req.params.id) as TicketComment[];
  res.json(comments);
});

router.post("/:id/comments", (req: any, res: any) => {
  const ticket = db.prepare("SELECT id FROM tickets WHERE id = ?").get(req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });

  const { text } = req.body || {};
  if (!text || !String(text).trim()) return res.status(400).json({ error: "Comment text is required" });

  const authorId = req.session?.adminId ?? null;
  const info = db
    .prepare("INSERT INTO ticket_comments (ticket_id, author_admin_id, text) VALUES (?, ?, ?)")
    .run(req.params.id, authorId, String(text).trim());

  const comment = db.prepare("SELECT * FROM ticket_comments WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(comment);
});

module.exports = router;
