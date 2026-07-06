import type { Admin, Project, Ticket, TicketComment } from "./types";

class ApiError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    ...options,
  });

  if (res.status === 401) {
    window.location.href = "/admin/login.html";
    throw new ApiError("Not authenticated");
  }

  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await res.json() : null;
  if (!res.ok) throw new ApiError((data && data.error) || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  me: () => request<{ id: number; username: string }>("/api/auth/me"),
  admins: () => request<Admin[]>("/api/admins"),
  project: (id: number) => request<Project>(`/api/projects/${id}`),
  tickets: (projectId: number) => request<Ticket[]>(`/api/projects/${projectId}/tickets`),

  createTicket: (body: Partial<Ticket> & { project_id: number; title: string }) =>
    request<Ticket>("/api/tickets", { method: "POST", body: JSON.stringify(body) }),

  updateTicket: (id: number, body: Partial<Ticket>) =>
    request<Ticket>(`/api/tickets/${id}`, { method: "PATCH", body: JSON.stringify(body) }),

  moveTicket: (id: number, status: string, orderedIds: number[]) =>
    request<Ticket>(`/api/tickets/${id}/move`, {
      method: "PATCH",
      body: JSON.stringify({ status, orderedIds }),
    }),

  deleteTicket: (id: number) => request<{ ok: true }>(`/api/tickets/${id}`, { method: "DELETE" }),

  comments: (ticketId: number) => request<TicketComment[]>(`/api/tickets/${ticketId}/comments`),

  addComment: (ticketId: number, text: string) =>
    request<TicketComment>(`/api/tickets/${ticketId}/comments`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
};
