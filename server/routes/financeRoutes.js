const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/summary", (req, res) => {
  const projects = db.prepare("SELECT * FROM projects").all();
  const potential = db.prepare("SELECT * FROM potential_projects").all();
  const runningCosts = db.prepare("SELECT * FROM running_costs").all();
  const maintenanceIncome = db.prepare("SELECT * FROM maintenance_income").all();

  const byCurrency = {};

  function bucket(currency) {
    if (!byCurrency[currency]) {
      byCurrency[currency] = {
        currency,
        made: 0,
        outstanding: 0,
        potential: 0,
        projectCount: 0,
        potentialCount: 0,
        monthlyRunningCosts: 0,
        monthlyMaintenanceIncome: 0,
      };
    }
    return byCurrency[currency];
  }

  for (const p of projects) {
    const b = bucket(p.currency || "EUR");
    b.made += p.amount_paid;
    b.outstanding += Math.max(p.price - p.amount_paid, 0);
    b.projectCount += 1;
  }

  for (const p of potential) {
    const b = bucket(p.currency || "EUR");
    b.potential += p.potential_price;
    b.potentialCount += 1;
  }

  for (const c of runningCosts) {
    bucket(c.currency || "EUR").monthlyRunningCosts += c.amount;
  }

  for (const m of maintenanceIncome) {
    bucket(m.currency || "EUR").monthlyMaintenanceIncome += m.amount;
  }

  const summary = Object.values(byCurrency).map((b) => ({
    ...b,
    pipelineTotal: b.outstanding + b.potential,
    netMonthlyRecurring: b.monthlyMaintenanceIncome - b.monthlyRunningCosts,
  }));

  res.json({
    byCurrency: summary,
    counts: {
      projects: projects.length,
      paid: projects.filter((p) => p.payment_status === "paid").length,
      partial: projects.filter((p) => p.payment_status === "partial").length,
      unpaid: projects.filter((p) => p.payment_status === "unpaid").length,
      potentialProjects: potential.length,
      runningCosts: runningCosts.length,
      maintenanceContracts: maintenanceIncome.length,
    },
  });
});

module.exports = router;
