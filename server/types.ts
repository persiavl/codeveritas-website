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
  labels: string | null; // JSON-encoded string[]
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
