import type { Admin } from "../types";
import { PRIORITIES } from "../types";

export type SortMode = "manual" | "due_date" | "priority" | "ticket_number";

export interface FilterState {
  search: string;
  assigneeId: number | "all";
  priority: string | "all";
  label: string | "all";
  hideCompleted: boolean;
  sortBy: SortMode;
}

export function Toolbar({
  filters,
  onChange,
  admins,
  availableLabels,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  admins: Admin[];
  availableLabels: string[];
}) {
  return (
    <div className="board-toolbar">
      <input
        type="search"
        placeholder="Search tickets…"
        value={filters.search}
        onChange={(e) => onChange({ ...filters, search: e.target.value })}
      />

      <select
        value={filters.assigneeId}
        onChange={(e) => onChange({ ...filters, assigneeId: e.target.value === "all" ? "all" : Number(e.target.value) })}
      >
        <option value="all">All assignees</option>
        {admins.map((a) => (
          <option key={a.id} value={a.id}>
            {a.username}
          </option>
        ))}
      </select>

      <select value={filters.priority} onChange={(e) => onChange({ ...filters, priority: e.target.value })}>
        <option value="all">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>

      <select value={filters.label} onChange={(e) => onChange({ ...filters, label: e.target.value })}>
        <option value="all">All labels</option>
        {availableLabels.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>

      <select value={filters.sortBy} onChange={(e) => onChange({ ...filters, sortBy: e.target.value as SortMode })}>
        <option value="manual">Manual order</option>
        <option value="due_date">Sort by due date</option>
        <option value="priority">Sort by priority</option>
        <option value="ticket_number">Sort by ticket number</option>
      </select>

      <div className="spacer" />

      <label className="hide-completed-toggle">
        <input
          type="checkbox"
          checked={filters.hideCompleted}
          onChange={(e) => onChange({ ...filters, hideCompleted: e.target.checked })}
        />
        Hide completed
      </label>
    </div>
  );
}
