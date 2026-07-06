export type TicketStatus = "planned" | "open" | "in_progress" | "blocked" | "completed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";

export interface Ticket {
  id: number;
  ticket_number: number;
  project_id: number;
  title: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  assignee_id: number | null;
  labels: string[];
  due_date: string | null;
  estimated_hours: number | null;
  spent_hours: number | null;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface TicketComment {
  id: number;
  ticket_id: number;
  author_admin_id: number | null;
  text: string;
  created_at: string;
}

export interface Project {
  id: number;
  name: string;
  client_name: string | null;
  price: number;
  currency: string;
  payment_status: "unpaid" | "partial" | "paid";
  amount_paid: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Admin {
  id: number;
  username: string;
  created_at: string;
}

export const STATUSES: { key: TicketStatus; label: string }[] = [
  { key: "planned", label: "Planned" },
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In Progress" },
  { key: "blocked", label: "Blocked" },
  { key: "completed", label: "Completed" },
];

export const PRIORITIES: { key: TicketPriority; label: string; color: string }[] = [
  { key: "low", label: "Low", color: "#8fa0b8" },
  { key: "medium", label: "Medium", color: "#3b82f6" },
  { key: "high", label: "High", color: "#fbbf24" },
  { key: "urgent", label: "Urgent", color: "#f87171" },
];
