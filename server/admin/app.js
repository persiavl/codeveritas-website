// --- tiny helpers -----------------------------------------------------

function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(amount, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "EUR" }).format(
      amount || 0
    );
  } catch {
    return `${(amount || 0).toFixed(2)} ${currency || ""}`;
  }
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || "GET",
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  });
  if (res.status === 401) {
    window.location.href = "/admin/login.html";
    throw new Error("Not authenticated");
  }
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await res.json() : null;
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

function badge(text, kind) {
  return `<span class="badge dot badge-${kind}">${esc(text)}</span>`;
}

// --- modal --------------------------------------------------------------

const modalRoot = document.getElementById("modal-root");

function closeModal() {
  modalRoot.innerHTML = "";
}

function openModal({ title, fields, initial = {}, submitLabel = "Save", onSubmit }) {
  const formId = "modal-form";
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal">
        <h2>${esc(title)}</h2>
        <form id="${formId}" class="form-grid"></form>
        <p class="form-error" id="modal-error"></p>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="modal-cancel">Cancel</button>
          <button type="submit" form="${formId}" class="btn" id="modal-submit">${esc(submitLabel)}</button>
        </div>
      </div>
    </div>`;

  const form = document.getElementById(formId);
  form.innerHTML = fields
    .map((f) => {
      const value = initial[f.name] ?? f.default ?? "";
      if (f.type === "select") {
        const opts = f.options
          .map((o) => `<option value="${esc(o.value)}" ${o.value === value ? "selected" : ""}>${esc(o.label)}</option>`)
          .join("");
        return `<div class="form-field" data-field="${f.name}"><label>${esc(f.label)}</label>
          <select name="${f.name}">${opts}</select></div>`;
      }
      if (f.type === "textarea") {
        return `<div class="form-field" data-field="${f.name}"><label>${esc(f.label)}</label>
          <textarea name="${f.name}" rows="3">${esc(value)}</textarea></div>`;
      }
      return `<div class="form-field" data-field="${f.name}"><label>${esc(f.label)}</label>
        <input type="${f.type || "text"}" name="${f.name}" value="${esc(value)}" ${f.step ? `step="${f.step}"` : ""} ${f.required ? "required" : ""} /></div>`;
    })
    .join("");

  document.getElementById("modal-cancel").addEventListener("click", closeModal);
  modalRoot.querySelector(".modal-backdrop").addEventListener("click", (e) => {
    if (e.target.classList.contains("modal-backdrop")) closeModal();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("modal-error");
    errorEl.textContent = "";
    const submitBtn = document.getElementById("modal-submit");
    submitBtn.disabled = true;
    const data = {};
    for (const f of fields) data[f.name] = new FormData(form).get(f.name);
    try {
      await onSubmit(data);
      closeModal();
    } catch (err) {
      errorEl.textContent = err.message;
      submitBtn.disabled = false;
    }
  });

  return form;
}

// --- table ----------------------------------------------------------------

function renderTable(columns, rows, emptyText) {
  if (rows.length === 0) {
    return `<table><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
      <tbody><tr class="empty-row"><td colspan="${columns.length}">${esc(emptyText)}</td></tr></tbody></table>`;
  }
  return `<table>
    <thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td>${c.render(r)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table>`;
}

// --- tabs -------------------------------------------------------------

const TABS = ["leads", "contacts", "projects", "potential", "costs", "maintenance", "finance", "admins"];
const main = document.getElementById("main");

function setActiveNav(tab) {
  document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
}

async function renderTab(tab) {
  setActiveNav(tab);
  main.innerHTML = `<p class="subtitle">Loading…</p>`;
  try {
    if (tab === "leads") return await renderLeads();
    if (tab === "contacts") return await renderContacts();
    if (tab === "projects") return await renderProjects();
    if (tab === "potential") return await renderPotential();
    if (tab === "costs") return await renderRunningCosts();
    if (tab === "maintenance") return await renderMaintenanceIncome();
    if (tab === "finance") return await renderFinance();
    if (tab === "admins") return await renderAdmins();
  } catch (err) {
    main.innerHTML = `<p class="form-error">${esc(err.message)}</p>`;
  }
}

function goTo(tab) {
  window.location.hash = tab;
}

window.addEventListener("hashchange", () => {
  const tab = window.location.hash.replace("#", "") || "leads";
  if (TABS.includes(tab)) renderTab(tab);
});

document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => goTo(btn.dataset.tab));
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await api("/api/auth/logout", { method: "POST" });
  window.location.href = "/admin/login.html";
});

// --- Leads --------------------------------------------------------------

const LEAD_STATUSES = ["new", "contacted", "qualified", "converted", "lost"];
const LEAD_STATUS_BADGE = { new: "accent", contacted: "neutral", qualified: "warning", converted: "good", lost: "critical" };

async function renderLeads() {
  const leads = await api("/api/leads");
  main.innerHTML = `
    <h1>Leads</h1>
    <p class="subtitle">Inquiries from the website contact form and manually added leads.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-lead">+ Add Lead</button></div>
    <div class="card">${renderTable(
      [
        { label: "Received", render: (l) => esc(formatDate(l.created_at)) },
        { label: "Name", render: (l) => `<strong>${esc(l.name)}</strong>` },
        { label: "Company / Role", render: (l) => esc([l.company, l.role].filter(Boolean).join(" — ")) },
        { label: "Email", render: (l) => esc(l.email) },
        { label: "Message", render: (l) => `<span style="color:var(--muted)">${esc((l.message || "").slice(0, 80))}${(l.message || "").length > 80 ? "…" : ""}</span>` },
        {
          label: "Source",
          render: (l) => badge(l.source === "website_contact_form" ? "Website" : "Manual", l.source === "website_contact_form" ? "accent" : "neutral"),
        },
        {
          label: "Status",
          render: (l) => `<select data-lead-status="${l.id}">${LEAD_STATUSES.map((s) => `<option value="${s}" ${s === l.status ? "selected" : ""}>${s}</option>`).join("")}</select>`,
        },
        { label: "", render: (l) => `<div class="row-actions"><button class="icon-btn danger" data-delete-lead="${l.id}">Delete</button></div>` },
      ],
      leads,
      "No leads yet. Submissions from the website's contact form will show up here automatically."
    )}</div>
  `;

  document.getElementById("add-lead").addEventListener("click", () => {
    openModal({
      title: "Add Lead",
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "company", label: "Company" },
        { name: "role", label: "Role" },
        { name: "email", label: "Email", type: "email" },
        { name: "message", label: "Message", type: "textarea" },
        { name: "deployment_preference", label: "Deployment preference" },
        { name: "status", label: "Status", type: "select", options: LEAD_STATUSES.map((s) => ({ value: s, label: s })), default: "new" },
      ],
      onSubmit: async (data) => {
        await api("/api/leads", { method: "POST", body: data });
        renderTab("leads");
      },
    });
  });

  main.querySelectorAll("[data-lead-status]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      await api(`/api/leads/${sel.dataset.leadStatus}`, { method: "PATCH", body: { status: sel.value } });
    });
  });

  main.querySelectorAll("[data-delete-lead]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this lead?")) return;
      await api(`/api/leads/${btn.dataset.deleteLead}`, { method: "DELETE" });
      renderTab("leads");
    });
  });
}

// --- Contacts -------------------------------------------------------------

const CONTACT_TYPES = ["developer", "partner", "other"];

async function renderContacts() {
  const contacts = await api("/api/contacts");
  main.innerHTML = `
    <h1>Contacts</h1>
    <p class="subtitle">Developers, partners, and other people you work with.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-contact">+ Add Contact</button></div>
    <div class="card">${renderTable(
      [
        { label: "Name", render: (c) => `<strong>${esc(c.name)}</strong>` },
        { label: "Type", render: (c) => badge(c.type, c.type === "developer" ? "accent" : c.type === "partner" ? "good" : "neutral") },
        { label: "Company", render: (c) => esc(c.company) },
        { label: "Email", render: (c) => esc(c.email) },
        { label: "Phone", render: (c) => esc(c.phone) },
        { label: "Notes", render: (c) => esc(c.notes) },
        {
          label: "",
          render: (c) => `<div class="row-actions"><button class="icon-btn" data-edit-contact="${c.id}">Edit</button><button class="icon-btn danger" data-delete-contact="${c.id}">Delete</button></div>`,
        },
      ],
      contacts,
      "No contacts yet."
    )}</div>
  `;

  function openContactModal(existing) {
    openModal({
      title: existing ? "Edit Contact" : "Add Contact",
      submitLabel: existing ? "Save changes" : "Add contact",
      initial: existing || {},
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "type", label: "Type", type: "select", options: CONTACT_TYPES.map((t) => ({ value: t, label: t })), default: "developer" },
        { name: "company", label: "Company" },
        { name: "email", label: "Email", type: "email" },
        { name: "phone", label: "Phone" },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
      onSubmit: async (data) => {
        if (existing) await api(`/api/contacts/${existing.id}`, { method: "PATCH", body: data });
        else await api("/api/contacts", { method: "POST", body: data });
        renderTab("contacts");
      },
    });
  }

  document.getElementById("add-contact").addEventListener("click", () => openContactModal(null));
  main.querySelectorAll("[data-edit-contact]").forEach((btn) => {
    btn.addEventListener("click", () => openContactModal(contacts.find((c) => c.id === Number(btn.dataset.editContact))));
  });
  main.querySelectorAll("[data-delete-contact]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this contact?")) return;
      await api(`/api/contacts/${btn.dataset.deleteContact}`, { method: "DELETE" });
      renderTab("contacts");
    });
  });
}

// --- Projects (current) ----------------------------------------------------

const CURRENCIES = ["EUR", "USD", "GBP"];
const PAYMENT_BADGE = { paid: "good", partial: "warning", unpaid: "critical" };

async function renderProjects() {
  const projects = await api("/api/projects");
  main.innerHTML = `
    <h1>Projects</h1>
    <p class="subtitle">Current projects, their price, and payment status.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-project">+ Add Project</button></div>
    <div class="card">${renderTable(
      [
        { label: "Name", render: (p) => `<a href="/admin/board/${p.id}" style="color:var(--text);font-weight:600;text-decoration:none;border-bottom:1px dotted var(--muted)">${esc(p.name)}</a>` },
        { label: "Client", render: (p) => esc(p.client_name) },
        { label: "Price", render: (p) => esc(formatMoney(p.price, p.currency)) },
        { label: "Payment", render: (p) => badge(p.payment_status, PAYMENT_BADGE[p.payment_status] || "neutral") },
        { label: "Paid", render: (p) => esc(formatMoney(p.amount_paid, p.currency)) },
        { label: "Remaining", render: (p) => esc(formatMoney(Math.max(p.price - p.amount_paid, 0), p.currency)) },
        {
          label: "",
          render: (p) => `<div class="row-actions"><a class="icon-btn" href="/admin/board/${p.id}">Board</a><button class="icon-btn" data-edit-project="${p.id}">Edit</button><button class="icon-btn danger" data-delete-project="${p.id}">Delete</button></div>`,
        },
      ],
      projects,
      "No projects yet."
    )}</div>
  `;

  function openProjectModal(existing) {
    const form = openModal({
      title: existing ? "Edit Project" : "Add Project",
      submitLabel: existing ? "Save changes" : "Add project",
      initial: existing || { currency: "EUR", payment_status: "unpaid" },
      fields: [
        { name: "name", label: "Project name", required: true },
        { name: "client_name", label: "Client" },
        { name: "price", label: "Price", type: "number", step: "0.01" },
        { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
        { name: "payment_status", label: "Payment status", type: "select", options: ["unpaid", "partial", "paid"].map((s) => ({ value: s, label: s })) },
        { name: "amount_paid", label: "Amount paid (if partial)", type: "number", step: "0.01" },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
      onSubmit: async (data) => {
        if (existing) await api(`/api/projects/${existing.id}`, { method: "PATCH", body: data });
        else await api("/api/projects", { method: "POST", body: data });
        renderTab("projects");
      },
    });

    function syncAmountPaidVisibility() {
      const status = form.querySelector('[name="payment_status"]').value;
      const field = form.querySelector('[data-field="amount_paid"]');
      field.style.display = status === "partial" ? "" : "none";
    }
    form.querySelector('[name="payment_status"]').addEventListener("change", syncAmountPaidVisibility);
    syncAmountPaidVisibility();
  }

  document.getElementById("add-project").addEventListener("click", () => openProjectModal(null));
  main.querySelectorAll("[data-edit-project]").forEach((btn) => {
    btn.addEventListener("click", () => openProjectModal(projects.find((p) => p.id === Number(btn.dataset.editProject))));
  });
  main.querySelectorAll("[data-delete-project]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this project?")) return;
      await api(`/api/projects/${btn.dataset.deleteProject}`, { method: "DELETE" });
      renderTab("projects");
    });
  });
}

// --- Potential projects (pipeline) -----------------------------------------

async function renderPotential() {
  const items = await api("/api/potential-projects");
  main.innerHTML = `
    <h1>Potential Projects</h1>
    <p class="subtitle">Upcoming opportunities and their potential value.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-potential">+ Add Potential Project</button></div>
    <div class="card">${renderTable(
      [
        { label: "Name", render: (p) => `<strong>${esc(p.name)}</strong>` },
        { label: "Client", render: (p) => esc(p.client_name) },
        { label: "Potential Price", render: (p) => esc(formatMoney(p.potential_price, p.currency)) },
        { label: "Notes", render: (p) => esc(p.notes) },
        {
          label: "",
          render: (p) => `<div class="row-actions">
            <button class="icon-btn" data-edit-potential="${p.id}">Edit</button>
            <button class="icon-btn" data-convert-potential="${p.id}">Mark won → Project</button>
            <button class="icon-btn danger" data-delete-potential="${p.id}">Delete</button>
          </div>`,
        },
      ],
      items,
      "No potential projects yet."
    )}</div>
  `;

  function openPotentialModal(existing) {
    openModal({
      title: existing ? "Edit Potential Project" : "Add Potential Project",
      submitLabel: existing ? "Save changes" : "Add",
      initial: existing || { currency: "EUR" },
      fields: [
        { name: "name", label: "Project name", required: true },
        { name: "client_name", label: "Client" },
        { name: "potential_price", label: "Potential price", type: "number", step: "0.01" },
        { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
      onSubmit: async (data) => {
        if (existing) await api(`/api/potential-projects/${existing.id}`, { method: "PATCH", body: data });
        else await api("/api/potential-projects", { method: "POST", body: data });
        renderTab("potential");
      },
    });
  }

  document.getElementById("add-potential").addEventListener("click", () => openPotentialModal(null));
  main.querySelectorAll("[data-edit-potential]").forEach((btn) => {
    btn.addEventListener("click", () => openPotentialModal(items.find((p) => p.id === Number(btn.dataset.editPotential))));
  });
  main.querySelectorAll("[data-delete-potential]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this potential project?")) return;
      await api(`/api/potential-projects/${btn.dataset.deletePotential}`, { method: "DELETE" });
      renderTab("potential");
    });
  });
  main.querySelectorAll("[data-convert-potential]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Move this to Projects as an unpaid project won?")) return;
      await api(`/api/potential-projects/${btn.dataset.convertPotential}/convert`, { method: "POST" });
      goTo("projects");
    });
  });
}

// --- Running costs (monthly) ------------------------------------------------

async function renderRunningCosts() {
  const costs = await api("/api/running-costs");
  main.innerHTML = `
    <h1>Running Costs</h1>
    <p class="subtitle">Recurring monthly expenses (hosting, tools, salaries, etc.).</p>
    <div class="toolbar"><div></div><button class="btn" id="add-cost">+ Add Running Cost</button></div>
    <div class="card">${renderTable(
      [
        { label: "Name", render: (c) => `<strong>${esc(c.name)}</strong>` },
        { label: "Amount / month", render: (c) => esc(formatMoney(c.amount, c.currency)) },
        { label: "Notes", render: (c) => esc(c.notes) },
        {
          label: "",
          render: (c) => `<div class="row-actions"><button class="icon-btn" data-edit-cost="${c.id}">Edit</button><button class="icon-btn danger" data-delete-cost="${c.id}">Delete</button></div>`,
        },
      ],
      costs,
      "No running costs yet."
    )}</div>
  `;

  function openCostModal(existing) {
    openModal({
      title: existing ? "Edit Running Cost" : "Add Running Cost",
      submitLabel: existing ? "Save changes" : "Add cost",
      initial: existing || { currency: "EUR" },
      fields: [
        { name: "name", label: "Name", required: true },
        { name: "amount", label: "Amount per month", type: "number", step: "0.01" },
        { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
      onSubmit: async (data) => {
        if (existing) await api(`/api/running-costs/${existing.id}`, { method: "PATCH", body: data });
        else await api("/api/running-costs", { method: "POST", body: data });
        renderTab("costs");
      },
    });
  }

  document.getElementById("add-cost").addEventListener("click", () => openCostModal(null));
  main.querySelectorAll("[data-edit-cost]").forEach((btn) => {
    btn.addEventListener("click", () => openCostModal(costs.find((c) => c.id === Number(btn.dataset.editCost))));
  });
  main.querySelectorAll("[data-delete-cost]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this running cost?")) return;
      await api(`/api/running-costs/${btn.dataset.deleteCost}`, { method: "DELETE" });
      renderTab("costs");
    });
  });
}

// --- Maintenance income (monthly) -------------------------------------------

async function renderMaintenanceIncome() {
  const items = await api("/api/maintenance-income");
  main.innerHTML = `
    <h1>Maintenance Income</h1>
    <p class="subtitle">Recurring monthly income from client maintenance contracts.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-maintenance">+ Add Maintenance Income</button></div>
    <div class="card">${renderTable(
      [
        { label: "Client", render: (m) => `<strong>${esc(m.client_name)}</strong>` },
        { label: "Amount / month", render: (m) => esc(formatMoney(m.amount, m.currency)) },
        { label: "Notes", render: (m) => esc(m.notes) },
        {
          label: "",
          render: (m) => `<div class="row-actions"><button class="icon-btn" data-edit-maint="${m.id}">Edit</button><button class="icon-btn danger" data-delete-maint="${m.id}">Delete</button></div>`,
        },
      ],
      items,
      "No maintenance income yet."
    )}</div>
  `;

  function openMaintenanceModal(existing) {
    openModal({
      title: existing ? "Edit Maintenance Income" : "Add Maintenance Income",
      submitLabel: existing ? "Save changes" : "Add income",
      initial: existing || { currency: "EUR" },
      fields: [
        { name: "client_name", label: "Client", required: true },
        { name: "amount", label: "Amount per month", type: "number", step: "0.01" },
        { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
        { name: "notes", label: "Notes", type: "textarea" },
      ],
      onSubmit: async (data) => {
        if (existing) await api(`/api/maintenance-income/${existing.id}`, { method: "PATCH", body: data });
        else await api("/api/maintenance-income", { method: "POST", body: data });
        renderTab("maintenance");
      },
    });
  }

  document.getElementById("add-maintenance").addEventListener("click", () => openMaintenanceModal(null));
  main.querySelectorAll("[data-edit-maint]").forEach((btn) => {
    btn.addEventListener("click", () => openMaintenanceModal(items.find((m) => m.id === Number(btn.dataset.editMaint))));
  });
  main.querySelectorAll("[data-delete-maint]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this maintenance income entry?")) return;
      await api(`/api/maintenance-income/${btn.dataset.deleteMaint}`, { method: "DELETE" });
      renderTab("maintenance");
    });
  });
}

// --- Financial summary -----------------------------------------------------

async function renderFinance() {
  const summary = await api("/api/finance/summary");
  const { byCurrency, counts } = summary;

  main.innerHTML = `
    <h1>Financial Summary</h1>
    <p class="subtitle">Money made so far, and money that could still come in.</p>
    ${
      byCurrency.length === 0
        ? `<p class="subtitle">No projects or potential projects yet.</p>`
        : byCurrency
            .map(
              (b) => `
      <div class="currency-section">
        <p class="currency-heading">${esc(b.currency)}</p>
        <div class="stat-grid">
          <div class="stat-tile">
            <div class="stat-label">Money made</div>
            <div class="stat-value good">${esc(formatMoney(b.made, b.currency))}</div>
            <div class="stat-sub">Collected across ${b.projectCount} project${b.projectCount === 1 ? "" : "s"}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Outstanding</div>
            <div class="stat-value">${esc(formatMoney(b.outstanding, b.currency))}</div>
            <div class="stat-sub">Signed, not yet collected</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Potential (pipeline)</div>
            <div class="stat-value accent">${esc(formatMoney(b.potential, b.currency))}</div>
            <div class="stat-sub">${b.potentialCount} upcoming opportunit${b.potentialCount === 1 ? "y" : "ies"}</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Total potential to be made</div>
            <div class="stat-value">${esc(formatMoney(b.pipelineTotal, b.currency))}</div>
            <div class="stat-sub">Outstanding + pipeline</div>
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat-tile">
            <div class="stat-label">Maintenance income</div>
            <div class="stat-value good">${esc(formatMoney(b.monthlyMaintenanceIncome, b.currency))}<span style="font-size:13px;color:var(--muted);font-weight:500;"> /mo</span></div>
            <div class="stat-sub">Recurring, from Maintenance Income</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Running costs</div>
            <div class="stat-value critical">${esc(formatMoney(b.monthlyRunningCosts, b.currency))}<span style="font-size:13px;color:var(--muted);font-weight:500;"> /mo</span></div>
            <div class="stat-sub">Recurring, from Running Costs</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Net monthly recurring</div>
            <div class="stat-value ${b.netMonthlyRecurring >= 0 ? "good" : "critical"}">${esc(formatMoney(b.netMonthlyRecurring, b.currency))}<span style="font-size:13px;color:var(--muted);font-weight:500;"> /mo</span></div>
            <div class="stat-sub">Maintenance income − running costs</div>
          </div>
        </div>
      </div>`
            )
            .join("")
    }
    <p class="subtitle">${counts.projects} project${counts.projects === 1 ? "" : "s"} total — ${badge(`${counts.paid} paid`, "good")} ${badge(`${counts.partial} partial`, "warning")} ${badge(`${counts.unpaid} unpaid`, "critical")}, plus ${counts.potentialProjects} potential project${counts.potentialProjects === 1 ? "" : "s"}, ${counts.runningCosts} running cost${counts.runningCosts === 1 ? "" : "s"}, and ${counts.maintenanceContracts} maintenance contract${counts.maintenanceContracts === 1 ? "" : "s"}.</p>
  `;
}

// --- Admins -----------------------------------------------------------

async function renderAdmins() {
  const [admins, me] = await Promise.all([api("/api/admins"), api("/api/auth/me")]);
  main.innerHTML = `
    <h1>Admins</h1>
    <p class="subtitle">People who can log into this dashboard.</p>
    <div class="toolbar"><div></div><button class="btn" id="add-admin">+ Add Admin</button></div>
    <div class="card">${renderTable(
      [
        { label: "Username", render: (a) => `${esc(a.username)}${a.id === me.id ? " <span style='color:var(--muted)'>(you)</span>" : ""}` },
        { label: "Created", render: (a) => esc(formatDate(a.created_at)) },
        { label: "", render: (a) => `<div class="row-actions">${admins.length > 1 ? `<button class="icon-btn danger" data-delete-admin="${a.id}">Delete</button>` : ""}</div>` },
      ],
      admins,
      "No admins."
    )}</div>
  `;

  document.getElementById("add-admin").addEventListener("click", () => {
    openModal({
      title: "Add Admin",
      fields: [
        { name: "username", label: "Username", required: true },
        { name: "password", label: "Password (min 8 characters)", type: "password", required: true },
      ],
      onSubmit: async (data) => {
        await api("/api/admins", { method: "POST", body: data });
        renderTab("admins");
      },
    });
  });

  main.querySelectorAll("[data-delete-admin]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Remove this admin account?")) return;
      try {
        await api(`/api/admins/${btn.dataset.deleteAdmin}`, { method: "DELETE" });
        if (Number(btn.dataset.deleteAdmin) === me.id) {
          window.location.href = "/admin/login.html";
          return;
        }
        renderTab("admins");
      } catch (err) {
        alert(err.message);
      }
    });
  });
}

// --- boot -------------------------------------------------------------

(async function init() {
  try {
    await api("/api/auth/me");
  } catch {
    return; // api() already redirected to login
  }
  const tab = window.location.hash.replace("#", "") || "leads";
  renderTab(TABS.includes(tab) ? tab : "leads");
})();
