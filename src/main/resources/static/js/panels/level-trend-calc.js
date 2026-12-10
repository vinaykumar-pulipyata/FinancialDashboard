/* How a level's total moved over the last months, for the sparkline and the "this month" pill on its tile. Pure: accounts and transactions in,
   numbers out. The line is worked BACK from today's total (the number on the tile) by taking away, month by month, what the level's accounts
   took in and paid out since: money in minus money out for an ordinary account, the other way round for a loan or a card (its balance is what
   is owed). So the last point is exactly the tile's total and nothing here can disagree with it.
   An approximation, said plainly: Mutual Funds and Shares are counted at what they cost and Withdraw moves the whole sale, so their past
   months are only roughly right, and a foreign account uses today's rate for its whole history. Nothing is saved and no balance changes. */

const LIABILITY_TYPES = new Set(["DEBT", "CREDIT_CARD"]);

/* "yyyy-mm" of a date string. */
const monthOf = day => day.slice(0, 7);

/* The month-end dates, oldest first, ending with today ("yyyy-mm-dd") as the end of the running month. */
export function trendMonths(today, months) {
    const [y, m] = today.split("-").map(Number);
    const out = [];
    for (let k = months - 1; k >= 0; k--) {
        const index = y * 12 + (m - 1) - k;
        const year = Math.floor(index / 12), month = (index % 12) + 1;
        out.push(k === 0 ? today : `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`);
    }
    return out;
}

/* levelAccounts: the accounts that make up the tile's total ({ id, type, balance, balanceInr }). Returns
   { points: [rupees, ...] oldest first, total, change (this month's movement), previous (the total at the end of last month), percent (or null) }. */
/* [date, rupees] for every transaction that moved the level's total, and the total today. */
function levelMoves(levelAccounts, transactions, today) {
    const total = levelAccounts.reduce((sum, a) => sum + (Number(a.balanceInr ?? a.balance) || 0), 0);
    const byId = new Map(levelAccounts.map(a => {
        const balance = Number(a.balance), inr = Number(a.balanceInr ?? a.balance);
        return [a.id, { liability: LIABILITY_TYPES.has(a.type), rate: balance !== 0 && Number.isFinite(inr / balance) ? inr / balance : 1 }];
    }));
    const moves = [];   // [date, rupees]: how each transaction moved the level's total
    for (const t of transactions) {
        if (t.date > today) continue;
        let delta = 0;
        const from = byId.get(t.fromAccountId), to = byId.get(t.toAccountId);
        if (from) delta += (from.liability ? 1 : -1) * (Number(t.amount) + Number(t.fee || 0)) * from.rate;
        if (to) delta += (to.liability ? -1 : 1) * Number(t.toAmount ?? t.amount) * to.rate;
        if (delta !== 0) moves.push([t.date, delta]);
    }
    return { total, moves };
}

/* What the level's total was at the end of `endDate` ("yyyy-mm-dd"): today's total less everything that moved it since. Approximate in the same ways as levelTrend. */
export function levelTotalAt(levelAccounts, transactions, today, endDate) {
    const { total, moves } = levelMoves(levelAccounts, transactions, today);
    return total - moves.filter(([date]) => date > endDate).reduce((sum, [, d]) => sum + d, 0);
}

export function levelTrend(levelAccounts, transactions, today, months = 6) {
    const { total, moves } = levelMoves(levelAccounts, transactions, today);
    const ends = trendMonths(today, months);
    const points = ends.map(end => total - moves.filter(([date]) => date > end).reduce((sum, [, d]) => sum + d, 0));
    const previous = points.length > 1 ? points[points.length - 2] : points[0];
    const change = total - previous;
    return { points, total, previous, change, percent: previous !== 0 ? change / Math.abs(previous) * 100 : null };
}

/* The line for the sparkline, as "x,y x,y ..." inside a width x height box (a flat series is a middle line). */
export function sparkPoints(points, width = 88, height = 26, pad = 2) {
    if (points.length < 2) return "";
    const lo = Math.min(...points), hi = Math.max(...points), span = hi - lo;
    return points.map((v, i) => `${(pad + i * (width - 2 * pad) / (points.length - 1)).toFixed(1)},${(span === 0 ? height / 2 : pad + (hi - v) / span * (height - 2 * pad)).toFixed(1)}`).join(" ");
}
