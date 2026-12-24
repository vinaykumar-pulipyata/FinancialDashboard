/* The credit card wallet in Accounts > Liabilities: the sums behind the summary above the cards and the little facts each card shows. No
   page code in here: every function takes its data as arguments, so it is tested on its own. Nothing is recalculated that the app
   already works out: a card's balance (what is owed), its limit and its next bill come in as arguments.

   Utilization is what is owed over the limit, as the card's own ring has always done it, with the thresholds of that ring: under 30 % is
   low, under 70 % moderate, from 70 % high. A card with no limit has no utilization. Amounts are in rupees: a card cannot be in another
   currency, and the caller passes each balance already in rupees (balanceInr), so nothing in another currency is ever added up as is. */

export const USE_MODERATE = 30, USE_HIGH = 70, TONES = 6;

/* A card's use of its limit: { used (percent, null with no limit), state ("none", "low", "mid" or "high"), available }. */
export function cardUsage(owed, limit) {
    const o = Number(owed) || 0, l = Number(limit) || 0;
    if (l <= 0) return { used: null, state: "none", available: null };
    const used = o / l * 100;
    return { used, state: used >= USE_HIGH ? "high" : used >= USE_MODERATE ? "mid" : "low", available: Math.max(l - o, 0) };
}

/* One of a fixed number of colour tones for a card, from its id, so a card keeps its look on every draw and neighbours differ. */
export const cardTone = id => Math.abs(Number(id) || 0) % TONES;

/* Why a card needs a look, or null: an overdue bill first, then a bill due within the soon window, then a limit used up to the high mark. */
export function cardAttention(usage, bill) {
    if (bill && bill.state === "overdue") return { kind: "overdue", text: "Overdue" };
    if (bill && bill.state === "soon") return { kind: "soon", text: bill.days === 0 ? "Due today" : bill.days === 1 ? "Due tomorrow" : `Due in ${bill.days} days` };
    if (usage.state === "high") return { kind: "high", text: "High use" };
    return null;
}

/* The summary of all the cards given (the active ones). cards: { id, balanceInr }, limits: Map id -> limit, bills: Map id -> nextBill() result or null.
   Total outstanding counts every card; the limit, the available credit and the utilization count only the cards that have a limit, so a
   card without one cannot lower the percentage. Upcoming counts the bills still to be paid (due, soon and overdue; not "clear"). */
export function walletSummary({ cards, limits, bills }) {
    let outstanding = 0, limit = 0, limitedOwed = 0, available = 0;
    const upcoming = { count: 0, amount: 0, nextDate: null, overdue: 0 };
    let attention = 0;
    for (const c of cards) {
        const owed = Number(c.balanceInr ?? c.balance) || 0, lim = Number(limits.get(c.id)) || 0, bill = bills.get(c.id) || null;
        outstanding += owed;
        const usage = cardUsage(owed, lim);
        if (lim > 0) { limit += lim; limitedOwed += owed; available += usage.available; }
        if (bill && bill.state !== "clear") {
            upcoming.count++;
            upcoming.amount += bill.amount;
            if (bill.state === "overdue") upcoming.overdue++;
            if (bill.dueDate && (!upcoming.nextDate || bill.dueDate < upcoming.nextDate)) upcoming.nextDate = bill.dueDate;
        }
        if (cardAttention(usage, bill)) attention++;
    }
    const used = limit > 0 ? limitedOwed / limit * 100 : null;
    return { count: cards.length, outstanding, limit, available, used,
        state: used === null ? "none" : used >= USE_HIGH ? "high" : used >= USE_MODERATE ? "mid" : "low", upcoming, attention };
}
