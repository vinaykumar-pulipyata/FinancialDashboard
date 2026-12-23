/* The next bill of a credit card, for the line at the top of its row. No page code in here: it takes the result of cardCycles()
   (card-cycles-calc.js) and today as arguments, so it is tested on its own.

   The bill is the oldest closed statement that is not settled yet (an old unpaid one comes before a newer one), for what is still left of
   it. state: "overdue" (past its due day), "soon" (due in 3 days or less), "due", or "clear" (every statement is settled; the next one is
   generated on statementDate). null when the card has no statement day, so there are no statements to look at. */

const SOON_DAYS = 3;
const dayCount = iso => Math.round(new Date(iso + "T00:00:00").getTime() / 864e5);

export function nextBill({ grouped, cycles, today }) {
    if (!grouped) return null;
    const open = cycles.filter(c => !c.open && c.bill && ["due", "part", "overdue"].includes(c.bill.state)).at(-1);
    if (!open) return { state: "clear", amount: 0, dueDate: null, days: null, statementDate: cycles[0].end };
    const days = open.dueDate ? dayCount(open.dueDate) - dayCount(today) : null;
    const state = open.bill.state === "overdue" ? "overdue" : days !== null && days <= SOON_DAYS ? "soon" : "due";
    return { state, amount: open.bill.left, dueDate: open.dueDate, days, statementDate: open.end };
}
