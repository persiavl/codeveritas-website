import { useEffect, useState } from "react";
import type { Admin, Ticket, TicketComment, TicketPriority, TicketStatus } from "../types";
import { PRIORITIES, STATUSES } from "../types";
import { api } from "../api";

export interface TicketDraft {
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee_id: number | null;
  due_date: string;
  labels: string[];
  estimated_hours: string;
  spent_hours: string;
}

function draftFromTicket(ticket: Ticket | null, fallbackStatus: TicketStatus): TicketDraft {
  if (!ticket) {
    return {
      title: "",
      description: "",
      status: fallbackStatus,
      priority: "medium",
      assignee_id: null,
      due_date: "",
      labels: [],
      estimated_hours: "",
      spent_hours: "",
    };
  }
  return {
    title: ticket.title,
    description: ticket.description || "",
    status: ticket.status,
    priority: ticket.priority,
    assignee_id: ticket.assignee_id,
    due_date: ticket.due_date || "",
    labels: ticket.labels,
    estimated_hours: ticket.estimated_hours != null ? String(ticket.estimated_hours) : "",
    spent_hours: ticket.spent_hours != null ? String(ticket.spent_hours) : "",
  };
}

export function TicketDrawer({
  ticket,
  fallbackStatus,
  admins,
  onClose,
  onSave,
  onDelete,
}: {
  ticket: Ticket | null;
  fallbackStatus: TicketStatus;
  admins: Admin[];
  onClose: () => void;
  onSave: (draft: TicketDraft) => Promise<void>;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<TicketDraft>(() => draftFromTicket(ticket, fallbackStatus));
  const [labelsText, setLabelsText] = useState(draft.labels.join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    if (ticket) api.comments(ticket.id).then(setComments).catch(() => {});
  }, [ticket]);

  async function handleSave() {
    if (!draft.title.trim()) {
      setError("Title is required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ ...draft, labels: labelsText.split(",").map((l) => l.trim()).filter(Boolean) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSaving(false);
    }
  }

  async function handleAddComment() {
    if (!ticket || !newComment.trim()) return;
    const comment = await api.addComment(ticket.id, newComment.trim());
    setComments((prev) => [...prev, comment]);
    setNewComment("");
  }

  return (
    <div className="drawer-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer">
        <div className="drawer-header">
          <span className="ticket-number">{ticket ? `#${ticket.ticket_number}` : "New ticket"}</span>
          <button className="drawer-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <input
          className="drawer-title-input"
          placeholder="Ticket title"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          autoFocus
        />

        <div className="drawer-field">
          <label>Description</label>
          <textarea
            rows={4}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </div>

        <div className="drawer-field-row">
          <div className="drawer-field">
            <label>Status</label>
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as TicketStatus })}>
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drawer-field">
            <label>Priority</label>
            <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as TicketPriority })}>
              {PRIORITIES.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="drawer-field-row">
          <div className="drawer-field">
            <label>Assignee</label>
            <select
              value={draft.assignee_id ?? ""}
              onChange={(e) => setDraft({ ...draft, assignee_id: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Unassigned</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.username}
                </option>
              ))}
            </select>
          </div>
          <div className="drawer-field">
            <label>Due date</label>
            <input type="date" value={draft.due_date} onChange={(e) => setDraft({ ...draft, due_date: e.target.value })} />
          </div>
        </div>

        <div className="drawer-field-row">
          <div className="drawer-field">
            <label>Estimated hours</label>
            <input
              type="number"
              step="0.5"
              value={draft.estimated_hours}
              onChange={(e) => setDraft({ ...draft, estimated_hours: e.target.value })}
            />
          </div>
          <div className="drawer-field">
            <label>Time spent (hours)</label>
            <input
              type="number"
              step="0.5"
              value={draft.spent_hours}
              onChange={(e) => setDraft({ ...draft, spent_hours: e.target.value })}
            />
          </div>
        </div>

        <div className="drawer-field">
          <label>Labels (comma separated)</label>
          <input type="text" value={labelsText} onChange={(e) => setLabelsText(e.target.value)} placeholder="bug, frontend" />
        </div>

        {error && <p className="drawer-error">{error}</p>}

        <div className="drawer-actions">
          <button className="btn" disabled={saving} onClick={handleSave}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          {onDelete && (
            <button className="btn danger" onClick={onDelete}>
              Delete
            </button>
          )}
        </div>

        {ticket && (
          <div className="comments-section">
            <h3>Comments</h3>
            {comments.map((c) => (
              <div key={c.id} className="comment-item">
                <div className="comment-meta">{new Date(c.created_at.replace(" ", "T") + "Z").toLocaleString()}</div>
                {c.text}
              </div>
            ))}
            <div className="comment-add-row">
              <input
                type="text"
                placeholder="Add a comment…"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
              />
              <button className="btn secondary" onClick={handleAddComment}>
                Add
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
