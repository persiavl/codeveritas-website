import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Admin, Ticket, TicketStatus } from "../types";
import { TicketCard } from "./TicketCard";

export function Column({
  status,
  label,
  tickets,
  adminsById,
  onOpenTicket,
  onAddTicket,
}: {
  status: TicketStatus;
  label: string;
  tickets: Ticket[];
  adminsById: Map<number, Admin>;
  onOpenTicket: (id: number) => void;
  onAddTicket: (status: TicketStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${status}` });

  return (
    <div className={`kanban-column${isOver ? " drag-over" : ""}`}>
      <div className="kanban-column-header">
        <span className="kanban-column-title">
          {label}
          <span className="kanban-column-count">{tickets.length}</span>
        </span>
        <button className="kanban-column-add" title="Add ticket" onClick={() => onAddTicket(status)}>
          +
        </button>
      </div>
      <div ref={setNodeRef} className="kanban-column-list">
        <SortableContext items={tickets.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tickets.length === 0 && <div className="kanban-column-empty">No tickets</div>}
          {tickets.map((t) => (
            <TicketCard key={t.id} ticket={t} assignee={t.assignee_id ? adminsById.get(t.assignee_id) : undefined} onOpen={() => onOpenTicket(t.id)} />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
