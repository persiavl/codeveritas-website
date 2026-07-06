const crypto = require("node:crypto");
const db = require("./db");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(derived, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function ensureBootstrapAdmin() {
  const count = db.prepare("SELECT COUNT(*) AS n FROM admins").get().n;
  if (count > 0) return;

  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "changeme123";
  db.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)").run(
    username,
    hashPassword(password)
  );
  console.warn(
    `[auth] No admin accounts existed. Created bootstrap admin "${username}" ` +
      `from ADMIN_USERNAME/ADMIN_PASSWORD. Log in and add a personal admin ` +
      `account, then consider removing this one.`
  );
}

function findAdminByUsername(username) {
  return db.prepare("SELECT * FROM admins WHERE username = ?").get(username);
}

module.exports = { hashPassword, verifyPassword, ensureBootstrapAdmin, findAdminByUsername };
