const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

test("Health at a glance draws three labelled rings with the same words beside them, and none of them carries an amount", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "core/currency.js", "panels/insights-calc.js", "panels/budget-calc.js", "panels/loan-calc.js",
        "panels/charts.js", "panels/health-calc.js", "panels/health.js");
    p.run(`emergencyFund = { configured: true, targetMode: "MONTHS", targetMonths: 6, progressPercent: 50, runwayMonths: 3 };
           accounts = [{ id: 7, type: "DEBT", active: true, openingBalance: 100000, balance: 60000 }]; transactions = [{ id: 1, date: "2026-01-05", kind: "EXPENSE", fromAccountId: 1, toAccountId: 7, amount: 40000 }];
           budgets = []; renderHealth()`);
    const box = p.node("nwHealth");
    assert.equal(box.find(n => n.tag === "li").length, 3);
    const rings = box.find(n => n.attrs && String(n.attrs.class).startsWith("health-ring"));
    assert.equal(rings.length, 3);
    assert.ok(rings.every(r => r.attrs.role === "img" && /: /.test(r.attrs["aria-label"])), "each ring is a labelled picture");
    assert.match(box.allText, /^Health at a glanceEmergency Fund3\.0 monthsof 6 months target · 50%Budgets/);
    assert.match(box.allText, /Debt paid40%1 loan still open/);
    assert.ok(!/₹/.test(box.allText), "no amount");
});
