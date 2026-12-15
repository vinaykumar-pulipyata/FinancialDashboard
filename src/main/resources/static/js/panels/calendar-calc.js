/* The Calendar's heatmaps, worked out from the transactions already loaded. No page code in here: every function takes its data as
   arguments and returns new values (nothing it is given is changed), so it is tested on its own.

   Expenses and income are counted apart and never netted. What counts is what Stats counts: income and expenses without transfers,
   without Loans Given / Loans Collected and without Balance Adjustments. The amounts are expected in rupees (rupeeTransactions() in
   core/currency.js converts a foreign one at the rate of its day and leaves out one with no rate). */

import { NOT_SPENDING_KEYS } from "../core/constants.js";
import { rupees2 } from "../core/util.js";

export const HEAT_WORDS = ["none", "very low", "low", "high", "very high"];   // what each level 0..4 is called, so colour is never the only sign

/* The income or expense transactions that count, as { date, kind, amount } (a new list). */
function heatSpending(transactions, categories) {
    const keyOf = new Map(categories.map(c => [c.id, c.systemKey]));
    return transactions
        .filter(t => (t.kind === "INCOME" || t.kind === "EXPENSE") && !NOT_SPENDING_KEYS.has(keyOf.get(t.categoryId)))
        .map(t => ({ date: t.date, kind: t.kind, amount: Number(t.amount) }));
}

/* A function from a day's total to its level, 0 to 4, from the month's own days: 0 for no activity, and 1 to 4 for the days that had activity,
   by a score that is half the day's rank and half its size against the month's biggest day. The rank (the share of active days below it, a
   tie counting half) keeps one huge day from making every other day look like nothing; the size keeps a small day from sharing a level with a
   big one just because both are among the busiest few (Rs 699, Rs 30,000 and Rs 60,000 are three different levels). No rupee threshold is
   written down. One active day, or days that all match, are in the middle of themselves (rank only) and read as level 3. */
function heatLevelOf(totals) {
    const active = totals.filter(v => v > 0).sort((a, b) => a - b);
    const biggest = active.length ? active[active.length - 1] : 0;
    const alike = active.length > 0 && active[0] === biggest;
    return amount => {
        if (!(amount > 0)) return 0;
        const below = active.filter(v => v < amount).length, equal = active.filter(v => v === amount).length;
        const rank = (below + equal / 2) / active.length;
        const score = alike ? rank : (rank + amount / biggest) / 2;
        return 1 + Math.min(3, Math.floor(score * 4));
    };
}

const emptySide = () => ({ total: 0, count: 0, average: 0, level: 0 });

/* Every day of a month: { iso, day, future, expense, income }, each side with total, count, average and level. A day after today is future
   (neutral, level 0, and not a quiet day). month0 counts from 0. */
export function monthHeat(transactions, categories, year, month0, todayIso) {
    const counted = heatSpending(transactions, categories);
    const length = new Date(year, month0 + 1, 0).getDate();
    const key = `${year}-${String(month0 + 1).padStart(2, "0")}-`;
    const days = [];
    for (let day = 1; day <= length; day++) {
        days.push({ iso: key + String(day).padStart(2, "0"), day, future: key + String(day).padStart(2, "0") > todayIso, expense: emptySide(), income: emptySide() });
    }
    const byIso = new Map(days.map(d => [d.iso, d]));
    for (const t of counted) {
        const d = byIso.get(t.date);
        if (!d) continue;
        const side = t.kind === "INCOME" ? d.income : d.expense;
        side.total += t.amount;
        side.count++;
    }
    for (const mode of ["expense", "income"]) {
        const levelOf = heatLevelOf(days.map(d => d[mode].total));
        for (const d of days) {
            d[mode].average = d[mode].count ? d[mode].total / d[mode].count : 0;
            d[mode].level = d.future ? 0 : levelOf(d[mode].total);
        }
    }
    return days;
}

/* The compact figures above the grid for one side ("expense" or "income"): the month's total, days with and without activity (a future day is
   neither), the highest day, and the average per active day. */
export function heatSummary(days, mode) {
    const past = days.filter(d => !d.future);
    const active = past.filter(d => d[mode].total > 0);
    const total = active.reduce((sum, d) => sum + d[mode].total, 0);
    const highest = active.reduce((best, d) => !best || d[mode].total > best[mode].total ? d : best, null);
    return {
        total, activeDays: active.length, quietDays: past.length - active.length,
        highest: highest ? { iso: highest.iso, amount: highest[mode].total } : null,
        averagePerActiveDay: active.length ? total / active.length : 0
    };
}

/* The words for a day's tooltip and accessible label: { title, lines }. */
export function heatText(day, mode, dateLabel) {
    const side = day[mode], word = mode === "income" ? "income" : "expenses";
    if (day.future) return { title: dateLabel, lines: ["Not yet"] };
    if (!side.count) return { title: dateLabel, lines: [mode === "income" ? "No income" : "No expenses"] };
    return {
        title: dateLabel,
        lines: [`Total ${word}: ${rupees2(side.total)}`, `Transactions: ${side.count}`, `Average transaction: ${rupees2(side.average)}`, `Level: ${HEAT_WORDS[side.level]}`]
    };
}

/* ---- The accounts heatmap: which accounts a day used. ----
   Every transaction counts (a transfer counts for both of its accounts), because the question is where money moved, not how much.
   An account's colour is its place among the accounts by id, modulo the twelve palette slots, so it never changes from month to month. */

export const ACCOUNT_SLOTS = 12;

/* The palette slot (0..11) of each account id. */
export function accountSlots(accounts) {
    const ids = accounts.map(a => a.id).sort((a, b) => a - b);
    return new Map(ids.map((id, i) => [id, i % ACCOUNT_SLOTS]));
}

/* Every day of a month: { iso, day, future, used, main } where used is [{ id, name, slot, count }] (most transactions first, then lower id)
   and main is the first of them or null. month0 counts from 0. */
export function monthAccounts(transactions, accounts, year, month0, todayIso) {
    const slots = accountSlots(accounts), names = new Map(accounts.map(a => [a.id, a.name]));
    const length = new Date(year, month0 + 1, 0).getDate();
    const key = `${year}-${String(month0 + 1).padStart(2, "0")}-`;
    const days = [];
    for (let day = 1; day <= length; day++) {
        const iso = key + String(day).padStart(2, "0");
        days.push({ iso, day, future: iso > todayIso, counts: new Map() });
    }
    const byIso = new Map(days.map(d => [d.iso, d]));
    for (const t of transactions) {
        const d = byIso.get(t.date);
        if (!d) continue;
        for (const id of new Set([t.fromAccountId, t.toAccountId].filter(v => v != null))) d.counts.set(id, (d.counts.get(id) || 0) + 1);
    }
    return days.map(({ counts, ...d }) => {
        const used = [...counts].map(([id, count]) => ({ id, name: names.get(id) || "Unknown account", slot: slots.has(id) ? slots.get(id) : 0, count }))
            .sort((a, b) => b.count - a.count || a.id - b.id);
        return { ...d, used, main: used.length ? used[0] : null };
    });
}

/* The figures above the grid: the accounts used in the month with their transaction counts and days (most used first), and the days with activity. */
export function accountsSummary(days) {
    const past = days.filter(d => !d.future);
    const total = new Map();
    for (const d of past) for (const u of d.used) {
        const t = total.get(u.id) || { id: u.id, name: u.name, slot: u.slot, count: 0, days: 0 };
        t.count += u.count;
        t.days++;
        total.set(u.id, t);
    }
    const accounts = [...total.values()].sort((a, b) => b.count - a.count || a.id - b.id);
    const active = past.filter(d => d.used.length).length;
    return { accounts, activeDays: active, quietDays: past.length - active };
}

/* The words for a day's tooltip and accessible label: { title, lines } (the accounts are named, so colour is never the only sign). */
export function accountsText(day, dateLabel) {
    if (day.future) return { title: dateLabel, lines: ["Not yet"] };
    if (!day.used.length) return { title: dateLabel, lines: ["No account used"] };
    return {
        title: dateLabel,
        lines: [day.used.length === 1 ? "1 account used" : `${day.used.length} accounts used`]
            .concat(day.used.map(u => `${u.name}: ${u.count} ${u.count === 1 ? "transaction" : "transactions"}`))
    };
}
