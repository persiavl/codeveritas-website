const express = require("express");
const db = require("../db");

const router = express.Router();

// Very small in-memory rate limiter to cut down on spam/abuse of the public
// contact endpoint. Not meant to be bulletproof, just a first line of defense.
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const hits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  timestamps.push(now);
  hits.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT_MAX;
}

router.post("/contact", (req, res) => {
  if (isRateLimited(req.ip)) {
    return res.status(429).json({ error: "Too many submissions. Please try again later." });
  }

  const { name, company, role, email, message, deployment } = req.body || {};

  if (!name || !String(name).trim() || !email || !String(email).trim()) {
    return res.status(400).json({ error: "Name and email are required" });
  }

  db.prepare(
    `INSERT INTO leads (name, company, role, email, message, deployment_preference, source, status)
     VALUES (?, ?, ?, ?, ?, ?, 'website_contact_form', 'new')`
  ).run(
    String(name).trim().slice(0, 200),
    company ? String(company).trim().slice(0, 200) : null,
    role ? String(role).trim().slice(0, 200) : null,
    String(email).trim().slice(0, 200),
    message ? String(message).trim().slice(0, 5000) : null,
    deployment ? String(deployment).trim().slice(0, 100) : null
  );

  res.status(201).json({ ok: true });
});

module.exports = router;
