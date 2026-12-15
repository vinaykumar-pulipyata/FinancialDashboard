/* Health at a glance (Net worth view): three small figures worked out from what the page already holds, with no money in them (months, counts and
   percentages), so they are the same whether the amounts are shown or hidden. Pure: data in, { key, title, state, ratio, value, sub } out.
     state  "good", "ok", "low" or "none" (not set up, or nothing to measure); ratio is 0 to 1 for the arc.
   Nothing here changes a balance or a rule: it only reads the Emergency Fund card, the budgets and the loans. */

import { budgetStatus } from "./budget-calc.js";
import { loanProgress } from "./loan-calc.js";
import { insMonthOf } from "./insights-calc.js";

const clamp = n => Math.min(1, Math.max(0, n));

/* How many months the Emergency Fund would cover, against its target. f is the Emergency Fund card's data. */
export function emergencyHealth(f) {
    const none = { key: "emergency", title: "Emergency Fund", state: "none", ratio: 0, value: "Not set up", sub: "Set a target on the Accounts view" };
    if (!f || !f.configured) return none;
    const runway = Number(f.runwayMonths);
    const ratio = clamp(Number(f.progressPercent) / 100);
    const targetMonths = f.targetMode === "MONTHS" ? Number(f.targetMonths)
        : Number(f.monthlyEssentialExpenses) > 0 ? Number(f.target) / Number(f.monthlyEssentialExpenses) : null;
    return {
        key: "emergency", title: "Emergency Fund", ratio,
        state: ratio >= 1 ? "good" : ratio >= 0.5 ? "ok" : "low",
        value: Number.isFinite(runway) ? `${runway.toFixed(1)} months` : `${Math.round(ratio * 100)}%`,
        sub: targetMonths ? `of ${Math.round(targetMonths * 10) / 10} months target · ${Math.round(ratio * 100)}%` : `${Math.round(ratio * 100)}% of target`,
    };
}

/* This month's budgets: how many are on track. today is "yyyy-mm-dd". */
export function budgetHealth(budgets, transactions, categories, today) {
    const { overall, rows } = budgetStatus(budgets, transactions, categories, insMonthOf(today), today);
    const all = [overall, ...rows].filter(Boolean);
    if (all.length === 0) return { key: "budgets", title: "Budgets", state: "none", ratio: 0, value: "None set", sub: "Add limits on the Budgets view" };
    const over = all.filter(r => r.state === "over").length, close = all.filter(r => r.state === "close").length;
    const ok = all.length - over - close;
    return {
        key: "budgets", title: "Budgets", ratio: ok / all.length,
        state: over > 0 ? "low" : close > 0 ? "ok" : "good",
        value: `${ok} of ${all.length}`,
        sub: over > 0 ? `${over} over its limit this month` : close > 0 ? `${close} close to its limit` : "on track this month",
    };
}

/* How much of the loans has been paid back (the Debt accounts; a credit card is a balance, not a loan). */
export function debtHealth(accounts, transactions, debtEmis) {
    const loans = accounts.filter(a => a.type === "DEBT" && a.active);
    if (loans.length === 0) return { key: "debt", title: "Debt paid", state: "none", ratio: 0, value: "No loans", sub: "nothing to pay back" };
    let total = 0, repaid = 0, left = 0;
    for (const loan of loans) {
        const p = loanProgress(loan, transactions, debtEmis ? debtEmis.get(loan.id) : 0);
        total += p.total; repaid += p.repaid; left += p.left;
    }
    const ratio = total > 0 ? clamp(repaid / total) : 0;
    const open = loans.filter(l => Number(l.balance) > 0).length;
    return {
        key: "debt", title: "Debt paid", ratio,
        state: left === 0 && total > 0 ? "good" : ratio >= 0.5 ? "good" : ratio >= 0.2 ? "ok" : "low",
        value: `${Math.floor(ratio * 1000) / 10}%`,
        sub: left === 0 && total > 0 ? "all paid back" : `${open} ${open === 1 ? "loan" : "loans"} still open`,
    };
}
