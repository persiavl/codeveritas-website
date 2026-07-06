import { useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import type { Admin, Ticket, TicketStatus } from "../types";
import { STATUSES } from "../types";
import { Column } from "./Column";
import { TicketCard } from "./TicketCard";

type ColumnMap = Record<TicketStatus, number[]>;

function groupByStatus(tickets: Ticket[]): ColumnMap {
  const map = Object.fromEntries(STATUSES.map((s) => [s.key, [] as number[]])) as ColumnMap;
  for (const t of tickets) map[t.status]?.push(t.id);
  return map;
}

function findContainer(columns: ColumnMap, id: number | string): TicketStatus | undefined {
  if (typeof id === "string" && id.startsWith("column:")) return id.slice(7) as TicketStatus;
  return STATUSES.find((s) => columns[s.key]?.includes(Number(id)))?.key;
}

export function KanbanBoard({
  tickets,
  adminsById,
  onOpenTicket,
  onAddTicket,
  onMove,
}: {
  tickets: Ticket[];
  adminsById: Map<number, Admin>;
  onOpenTicket: (id: number) => void;
  onAddTicket: (status: TicketStatus) => void;
  onMove: (ticketId: number, status: TicketStatus, orderedIds: number[]) => void;
}) {
  const ticketsById = new Map(tickets.map((t) => [t.id, t]));
  const [columns, setColumns] = useState<ColumnMap>(() => groupByStatus(tickets));
  const [activeId, setActiveId] = useState<number | null>(null);

  // Re-sync whenever the underlying ticket list changes (new data, filters,
  // sort mode, etc.) — but not mid-drag, where local state is authoritative.
  useEffect(() => {
    if (activeId === null) setColumns(groupByStatus(tickets));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(Number(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeContainer = findContainer(columns, active.id);
    const overContainer = findContainer(columns, over.id);
    if (!activeContainer || !overContainer || activeContainer === overContainer) return;

    setColumns((prev) => {
      const activeItems = prev[activeContainer].filter((id) => id !== Number(active.id));
      const overItems = prev[overContainer];
      const overIndex = overItems.indexOf(Number(over.id));
      const insertAt = overIndex >= 0 ? overIndex : overItems.length;
      return {
        ...prev,
        [activeContainer]: activeItems,
        [overContainer]: [...overItems.slice(0, insertAt), Number(active.id), ...overItems.slice(insertAt)],
      };
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const container = findContainer(columns, over.id);
    if (!container) return;

    const items = columns[container];
    const oldIndex = items.indexOf(Number(active.id));
    const newIndex = typeof over.id === "number" || !String(over.id).startsWith("column:")
      ? items.indexOf(Number(over.id))
      : items.length - 1;

    const finalItems = oldIndex >= 0 && newIndex >= 0 ? arrayMove(items, oldIndex, newIndex) : items;
    setColumns((prev) => ({ ...prev, [container]: finalItems }));
    onMove(Number(active.id), container, finalItems);
  }

  const activeTicket = activeId ? ticketsById.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="kanban-board">
        {STATUSES.map((s) => (
          <Column
            key={s.key}
            status={s.key}
            label={s.label}
            tickets={columns[s.key].map((id) => ticketsById.get(id)).filter((t): t is Ticket => !!t)}
            adminsById={adminsById}
            onOpenTicket={onOpenTicket}
            onAddTicket={onAddTicket}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTicket && <TicketCard ticket={activeTicket} assignee={activeTicket.assignee_id ? adminsById.get(activeTicket.assignee_id) : undefined} onOpen={() => {}} />}
      </DragOverlay>
    </DndContext>
  );
}
