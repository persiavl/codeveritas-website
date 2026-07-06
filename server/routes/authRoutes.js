const express = require("express");
const { verifyPassword, findAdminByUsername } = require("../auth");

const router = express.Router();

router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const admin = findAdminByUsername(username);
  if (!admin || !verifyPassword(password, admin.password_hash)) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  req.session.adminId = admin.id;
  req.session.username = admin.username;
  res.json({ id: admin.id, username: admin.username });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.get("/me", (req, res) => {
  if (!req.session || !req.session.adminId) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  res.json({ id: req.session.adminId, username: req.session.username });
});

module.exports = router;
