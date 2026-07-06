const path = require("node:path");
const fs = require("node:fs");

// Load .env if present, without adding a dependency.
const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

const express = require("express");
const session = require("express-session");

const { ensureBootstrapAdmin } = require("./auth");
const requireAuth = require("./middleware/requireAuth");

const authRoutes = require("./routes/authRoutes");
const publicRoutes = require("./routes/publicRoutes");
const leadsRoutes = require("./routes/leadsRoutes");
const contactsRoutes = require("./routes/contactsRoutes");
const projectsRoutes = require("./routes/projectsRoutes");
const potentialProjectsRoutes = require("./routes/potentialProjectsRoutes");
const runningCostsRoutes = require("./routes/runningCostsRoutes");
const maintenanceIncomeRoutes = require("./routes/maintenanceIncomeRoutes");
const ticketsRoutes = require("./routes/ticketsRoutes.ts");
const financeRoutes = require("./routes/financeRoutes");
const adminsRoutes = require("./routes/adminsRoutes");

ensureBootstrapAdmin();

const app = express();
const PORT = process.env.PORT || 3000;
const projectRoot = path.join(__dirname, "..");
const isProduction = process.env.NODE_ENV === "production";

// Hostinger (and most hosts) put the app behind a reverse proxy that
// terminates HTTPS, so Express needs this to see requests as secure via
// the X-Forwarded-Proto header — otherwise secure cookies never get set.
app.set("trust proxy", 1);

app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
);

// Public API (no auth) — the live website's contact form posts here.
app.use("/api/public", publicRoutes);
app.use("/api/auth", authRoutes);

// Admin API (session required).
app.use("/api/leads", requireAuth, leadsRoutes);
app.use("/api/contacts", requireAuth, contactsRoutes);
app.use("/api/projects", requireAuth, projectsRoutes);
app.use("/api/potential-projects", requireAuth, potentialProjectsRoutes);
app.use("/api/running-costs", requireAuth, runningCostsRoutes);
app.use("/api/maintenance-income", requireAuth, maintenanceIncomeRoutes);
app.use("/api/tickets", requireAuth, ticketsRoutes);
app.use("/api/finance", requireAuth, financeRoutes);
app.use("/api/admins", requireAuth, adminsRoutes);

// Admin dashboard static SPA. The static files themselves hold no data (only
// UI code), so they're served openly; app.js calls /api/auth/me on load and
// redirects to login.html if there's no active session. All actual data
// comes from the /api/* routes above, which are gated by requireAuth.
app.use("/admin", express.static(path.join(__dirname, "admin")));
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "admin", "index.html")));

// Project Dashboard / Kanban board — separate React+TS build (admin-client/),
// its compiled output committed here just like the marketing site's dist.
app.use("/admin/board", express.static(path.join(__dirname, "admin-board")));
app.get("/admin/board/*", (req, res) => res.sendFile(path.join(__dirname, "admin-board", "index.html")));

app.get("/admin/*", (req, res) => res.sendFile(path.join(__dirname, "admin", "index.html")));

// The existing marketing site (built dist output) — served as-is.
app.use(express.static(projectRoot, { index: "index.html" }));

app.listen(PORT, () => {
  console.log(`Code Veritas server running at http://localhost:${PORT}`);
  console.log(`Admin dashboard at http://localhost:${PORT}/admin`);
});
