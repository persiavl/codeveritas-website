import type { Project, Ticket } from "../types";

const PAYMENT_BADGE: Record<string, string> = { paid: "#34d399", partial: "#fbbf24", unpaid: "#f87171" };

export function ProjectHeader({ project, tickets }: { project: Project; tickets: Ticket[] }) {
  const total = tickets.length;
  const completed = tickets.filter((t) => t.status === "completed").length;
  const remaining = total - completed;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="project-header">
      <div className="project-header-top">
        <div>
          <h1>{project.name}</h1>
          <div className="project-meta">
            {project.client_name || "No client set"}
            {" · "}
            <span className="badge dot" style={{ color: PAYMENT_BADGE[project.payment_status] }}>
              {project.payment_status}
            </span>
          </div>
        </div>
      </div>
      <div className="project-stats">
        <div className="stat-tile">
          <div className="label">Total tickets</div>
          <div className="value">{total}</div>
        </div>
        <div className="stat-tile">
          <div className="label">Completed</div>
          <div className="value">{completed}</div>
        </div>
        <div className="stat-tile">
          <div className="label">Remaining</div>
          <div className="value">{remaining}</div>
        </div>
        <div className="stat-tile">
          <div className="label">Progress</div>
          <div className="value">{progress}%</div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
