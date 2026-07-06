import { useEffect, useMemo, useState } from "react";
import type { Admin, Project, Ticket, TicketStatus } from "./types";
import { api } from "./api";
import "./board.css";
import { ProjectHeader } from "./components/ProjectHeader";
import { Toolbar, type FilterState } from "./components/Toolbar";
import { KanbanBoard } from "./components/KanbanBoard";
import { TicketDrawer, type TicketDraft } from "./components/TicketDrawer";

function getProjectIdFromUrl(): number | null {
  const match = window.location.pathname.match(/\/admin\/board\/(\d+)/);
  return match ? Number(match[1]) : null;
}

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function sortTickets(tickets: Ticket[], sortBy: FilterState["sortBy"]): Ticket[] {
  const copy = [...tickets];
  if (sortBy === "due_date") {
    copy.sort((a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999"));
  } else if (sortBy === "priority") {
    copy.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  } else if (sortBy === "ticket_number") {
    copy.sort((a, b) => a.ticket_number - b.ticket_number);
  }
  return copy;
}

type DrawerState = { mode: "create"; status: TicketStatus } | { mode: "edit"; ticket: Ticket } | null;

export default function App() {
  const projectId = useMemo(getProjectIdFromUrl, []);
  const [project, setProject] = useState<Project | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [filters, setFilters] = useState<FilterState>({
    search: "",
    assigneeId: "all",
    priority: "all",
    label: "all",
    hideCompleted: false,
    sortBy: "manual",
  });

  useEffect(() => {
    if (!projectId) {
      setError("No project specified in the URL.");
      setLoading(false);
      return;
    }
    Promise.all([api.me(), api.project(projectId), api.tickets(projectId), api.admins()])
      .then(([, projectData, ticketsData, adminsData]) => {
        setProject(projectData);
        setTickets(ticketsData);
        setAdmins(adminsData);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [projectId]);

  const adminsById = useMemo(() => new Map(admins.map((a) => [a.id, a])), [admins]);

  const availableLabels = useMemo(() => {
    const set = new Set<string>();
    tickets.forEach((t) => t.labels.forEach((l) => set.add(l)));
    return Array.from(set).sort();
  }, [tickets]);

  const visibleTickets = useMemo(() => {
    let result = tickets;
    if (filters.hideCompleted) result = result.filter((t) => t.status !== "completed");
    if (filters.assigneeId !== "all") result = result.filter((t) => t.assignee_id === filters.assigneeId);
    if (filters.priority !== "all") result = result.filter((t) => t.priority === filters.priority);
    if (filters.label !== "all") result = result.filter((t) => t.labels.includes(filters.label));
    if (filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter(
        (t) => t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q)
      );
    }
    return sortTickets(result, filters.sortBy);
  }, [tickets, filters]);

  function handleMove(ticketId: number, status: TicketStatus, orderedIds: number[]) {
    setTickets((prev) => {
      const byId = new Map(prev.map((t) => [t.id, t]));
      orderedIds.forEach((id, index) => {
        const t = byId.get(id);
        if (t) byId.set(id, { ...t, status, order_index: index });
      });
      return prev.map((t) => byId.get(t.id) ?? t);
    });
    api.moveTicket(ticketId, status, orderedIds).catch(() => {
      setError("Couldn't save the new order — reloading tickets.");
      if (projectId) api.tickets(projectId).then(setTickets);
    });
  }

  async function handleSaveTicket(draft: TicketDraft) {
    if (!projectId) return;
    const payload = {
      title: draft.title.trim(),
      description: draft.description || null,
      status: draft.status,
      priority: draft.priority,
      assignee_id: draft.assignee_id,
      due_date: draft.due_date || null,
      labels: draft.labels,
      estimated_hours: draft.estimated_hours ? Number(draft.estimated_hours) : null,
      spent_hours: draft.spent_hours ? Number(draft.spent_hours) : null,
    };

    if (drawer?.mode === "edit") {
      const updated = await api.updateTicket(drawer.ticket.id, payload);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } else {
      const created = await api.createTicket({ ...payload, project_id: projectId });
      setTickets((prev) => [...prev, created]);
    }
    setDrawer(null);
  }

  async function handleDeleteTicket() {
    if (drawer?.mode !== "edit") return;
    if (!window.confirm("Delete this ticket? This can't be undone.")) return;
    await api.deleteTicket(drawer.ticket.id);
    setTickets((prev) => prev.filter((t) => t.id !== drawer.ticket.id));
    setDrawer(null);
  }

  if (loading) return <div className="center-screen">Loading project…</div>;
  if (error && !project) return <div className="center-screen">{error}</div>;
  if (!project) return null;

  return (
    <div className="board-page">
      <a className="back-link" href="/admin/#projects">
        ← Back to Projects
      </a>
      <ProjectHeader project={project} tickets={tickets} />
      <Toolbar filters={filters} onChange={setFilters} admins={admins} availableLabels={availableLabels} />
      {error && <p className="drawer-error">{error}</p>}
      <KanbanBoard
        tickets={visibleTickets}
        adminsById={adminsById}
        onOpenTicket={(id) => {
          const t = tickets.find((tk) => tk.id === id);
          if (t) setDrawer({ mode: "edit", ticket: t });
        }}
        onAddTicket={(status) => setDrawer({ mode: "create", status })}
        onMove={handleMove}
      />
      {drawer && (
        <TicketDrawer
          ticket={drawer.mode === "edit" ? drawer.ticket : null}
          fallbackStatus={drawer.mode === "create" ? drawer.status : "planned"}
          admins={admins}
          onClose={() => setDrawer(null)}
          onSave={handleSaveTicket}
          onDelete={drawer.mode === "edit" ? handleDeleteTicket : undefined}
        />
      )}
    </div>
  );
}
