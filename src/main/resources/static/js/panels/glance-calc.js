/* The one bar and one sentence on the Future Expenses Ledger, Mutual Funds and Shares cards (the Emergency Fund card has its own, the same shape).
   Pure: the card's data in, { ratio (0 to 1), state ("good", "close" or "short"), text } out. Nothing here changes a balance. */

const glanceClamp = n => Math.min(1, Math.max(0, n));
const glanceNumber = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const glanceMoney = n => "₹" + glanceNumber.format(Math.abs(Number(n)));

/* The Ledger: how much of the bills that have an amount is already set aside. The Buffer has no bill, so it is left out. */
export function ledgerGlance(ledger) {
    const bills = (ledger.buckets || []).filter(b => !b.buffer && b.paymentAmount != null && Number(b.paymentAmount) > 0);
    if (bills.length === 0) return null;
    const need = bills.reduce((sum, b) => sum + Number(b.paymentAmount), 0);
    const have = bills.reduce((sum, b) => sum + Math.min(Number(b.balance), Number(b.paymentAmount)), 0);
    const funded = bills.filter(b => b.funded).length;
    const ratio = glanceClamp(have / need);
    return {
        ratio, state: funded === bills.length ? "good" : ratio >= 0.5 ? "close" : "short",
        text: funded === bills.length ? `All ${bills.length} ${bills.length === 1 ? "bill is" : "bills are"} fully funded`
            : `${funded} of ${bills.length} bills fully funded · ${glanceMoney(need - have)} still to set aside`,
    };
}

/* A portfolio: how much of what it is worth today is what you put in (the rest is gain), or, in a loss, how much of what you put in is left.
   p has investedAmount, currentValue, gain and gainPercent. */
export function portfolioGlance(p) {
    const invested = Number(p.investedAmount), current = Number(p.currentValue);
    if (!(invested > 0) && !(current > 0)) return null;
    const gain = Number(p.gain);
    if (!(gain < 0)) {
        const ratio = current > 0 ? glanceClamp(invested / current) : 0;
        return { ratio, state: "good", text: gain > 0 ? `${Math.round(ratio * 100)}% of today's value is what you put in; the rest is gain` : "Worth exactly what was put in" };
    }
    const ratio = invested > 0 ? glanceClamp(current / invested) : 0;
    return { ratio, state: "short", text: `${Math.round(ratio * 100)}% of what you put in is left` };
}
