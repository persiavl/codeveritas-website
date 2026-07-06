import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Admin, Ticket } from "../types";
import { PRIORITIES } from "../types";

function initials(username: string): string {
  return username.slice(0, 2).toUpperCase();
}

function isOverdue(dueDate: string): boolean {
  return new Date(dueDate) < new Date(new Date().toDateString());
}

export function TicketCard({
  ticket,
  assignee,
  onOpen,
}: {
  ticket: Ticket;
  assignee?: Admin;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: ticket.id,
  });

  const priority = PRIORITIES.find((p) => p.key === ticket.priority);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    ["--priority-color" as string]: priority?.color,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`ticket-card${isDragging ? " dragging" : ""}`}
      onDoubleClick={onOpen}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
    >
      <div className="ticket-card-top">
        <span className="ticket-number">#{ticket.ticket_number}</span>
        <span className="badge dot" style={{ color: priority?.color }}>
          {priority?.label}
        </span>
      </div>
      <div className="ticket-title">{ticket.title}</div>
      {ticket.description && <div className="ticket-desc-preview">{ticket.description}</div>}
      <div className="ticket-meta-row">
        {ticket.labels.length > 0 && (
          <div className="ticket-labels">
            {ticket.labels.map((l) => (
              <span key={l} className="ticket-label-chip">
                {l}
              </span>
            ))}
          </div>
        )}
        {ticket.due_date && (
          <span className={`ticket-due-date${isOverdue(ticket.due_date) ? " overdue" : ""}`}>
            {new Date(ticket.due_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </span>
        )}
        {assignee && <span className="ticket-assignee" title={assignee.username}>{initials(assignee.username)}</span>}
      </div>
    </div>
  );
}
