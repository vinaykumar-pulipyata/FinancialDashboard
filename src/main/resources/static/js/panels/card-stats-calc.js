/* Credit card stats: what was spent on a card in each calendar month. No page code in here: every function takes its data as
   arguments, so it is tested on its own.

   Spent means money that left the card (the amount plus any fee), the same as "Spent" in a statement cycle (card-cycles-calc.js);
   payments into the card are not spending. Months are calendar months, not statement cycles. */

const monthOf = iso => iso.slice(0, 7);

/* The key of the month `back` months before `key` ("2026-03", 3 -> "2025-12"). */
function monthBefore(key, back) {
    const [y, m] = key.split("-").map(Number);
    const d = new Date(y, m - 1 - back, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/* Spending per month of one card, oldest first: [{ key: "2026-10", spent }], for the `months` months ending with the month of `today`, but
   never starting before the card's first transaction (a card with none gives an empty list). A month with no spending is 0. */
export function cardMonthlySpend({ card, transactions, today, months = 12 }) {
    const out = transactions.filter(t => t.fromAccountId === card.id);
    const mine = transactions.filter(t => t.fromAccountId === card.id || t.toAccountId === card.id);
    if (mine.length === 0) return [];
    const first = mine.reduce((low, t) => t.date < low ? t.date : low, mine[0].date);
    const last = monthOf(today);
    const keys = [];
    for (let back = months - 1; back >= 0; back--) {
        const key = monthBefore(last, back);
        if (key >= monthOf(first)) keys.push(key);
    }
    const totals = new Map(keys.map(k => [k, 0]));
    for (const t of out) {
        const key = monthOf(t.date);
        if (totals.has(key)) totals.set(key, totals.get(key) + Number(t.amount) + Number(t.fee || 0));
    }
    return keys.map(key => ({ key, spent: Math.round(totals.get(key) * 100) / 100 }));
}

/* What the stats say: the total and monthly average over the months shown, the busiest month, and how the latest month compares with the one
   before it (change, and changePct, null when the month before was 0 or there is only one month). null when nothing was spent. */
export function cardSpendSummary(points) {
    const total = points.reduce((s, p) => s + p.spent, 0);
    if (points.length === 0 || total <= 0) return null;
    const top = points.reduce((best, p) => p.spent > best.spent ? p : best, points[0]);
    const latest = points[points.length - 1], before = points.length > 1 ? points[points.length - 2] : null;
    const change = before ? Math.round((latest.spent - before.spent) * 100) / 100 : null;
    return { total: Math.round(total * 100) / 100, average: Math.round(total / points.length * 100) / 100, topKey: top.key, topSpent: top.spent,
        latestKey: latest.key, latestSpent: latest.spent, change, changePct: before && before.spent > 0 ? Math.round(change / before.spent * 100) : null };
}
