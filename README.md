# Code Veritas — backend & admin dashboard

A small Express + SQLite backend that sits behind the existing marketing
site: it receives real submissions from the website's contact form and
gives you an admin dashboard to manage leads, contacts, projects, and
finances.

## Run it

```bash
npm install
cp .env.example .env   # then edit ADMIN_USERNAME / ADMIN_PASSWORD / SESSION_SECRET
npm start              # or: npm run dev  (auto-restarts on file changes)
```

Then open:

- **http://localhost:3000/** — the marketing site (unchanged, served as-is)
- **http://localhost:3000/admin/** — the admin dashboard

The first time the server runs against an empty database it creates one
admin account from `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env` (defaults
to `admin` / `changeme123` if you don't set them). Log in, add yourself as
a personal admin from the **Admins** tab, and consider removing the
bootstrap account afterward.

## What's in the dashboard

- **Leads** — every submission from the website's contact form lands here
  automatically (tagged "Website"), plus a form to add leads manually
  (tagged "Manual"). Status is editable inline (new / contacted /
  qualified / converted / lost).
- **Contacts** — developers, partners, or other people you work with.
- **Projects** — current projects with price, currency, and payment
  status (unpaid / partial / paid), tracking amount paid and remaining.
- **Potential Projects** — upcoming opportunities with a potential price.
  A "Mark won → Project" button promotes one into a real Project.
- **Running Costs** — recurring monthly expenses (hosting, tools,
  salaries, etc.).
- **Maintenance Income** — recurring monthly income from client
  maintenance contracts.
- **Financial Summary** — money made (collected), money outstanding
  (signed but not yet collected), pipeline (potential projects), and
  monthly recurring numbers (maintenance income − running costs = net
  monthly recurring) — all broken out per currency.
- **Admins** — add or remove admin accounts (at least one must remain).

## How the contact form connects to this

The marketing site is a pre-built static bundle (`index.html` + hashed
files in `assets/`) — there's no source project for it on this machine,
only the compiled output. Its contact form previously didn't submit
anywhere at all (it just showed a fake "Inquiry received" message).
`assets/index-ByYVYb0D.js` has been patched in place so the "Send
inquiry" button now POSTs the form fields to `/api/public/contact`
before showing that same success message. If you ever get access to the
original frontend source and rebuild it, you'll need to re-apply that
wiring (or re-implement it properly in source) since a fresh build would
overwrite this patched file.

## Data & security notes

- Data lives in `data/app.db` (SQLite, gitignored), or in `$DATA_DIR/app.db`
  when the `DATA_DIR` environment variable is set — use that in production
  to keep the database outside the app folder. Back it up like any
  other file — there's no separate database server.
- Sessions are cookie-based (`express-session`), currently using the
  default in-memory store — fine for local/single-process use. If you
  deploy this to a real host, swap in a persistent session store and set
  `cookie.secure = true` behind HTTPS.
- The public `/api/public/contact` endpoint has a basic in-memory rate
  limit (5 submissions per 10 minutes per IP) to reduce spam; it's not
  bulletproof.

## API overview

| Route | Auth | Purpose |
|---|---|---|
| `POST /api/public/contact` | none | Website contact form submissions |
| `POST /api/auth/login` / `logout`, `GET /api/auth/me` | session | Admin login |
| `/api/leads` | session | List/add/update/delete leads |
| `/api/contacts` | session | List/add/update/delete contacts |
| `/api/projects` | session | List/add/update/delete current projects |
| `/api/potential-projects` (+ `/:id/convert`) | session | List/add/update/delete/convert pipeline projects |
| `/api/running-costs` | session | List/add/update/delete monthly running costs |
| `/api/maintenance-income` | session | List/add/update/delete monthly maintenance income |
| `/api/finance/summary` | session | Aggregated financial numbers |
| `/api/admins` | session | List/add/delete admin accounts |
