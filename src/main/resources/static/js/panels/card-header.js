/* The top of a credit card's row in the Accounts view: the next bill in one line (what to pay and by when) and the ring that shows how
   much of the limit is used. The sums are in card-bill-calc.js and card-cycles-calc.js. */

import { cardDueDays, cardStatementDays, transactions } from "../core/state.js";
import { el, growsOnce, isoDay, rupees } from "../core/util.js";
import { cardCycles } from "./card-cycles-calc.js";
import { nextBill } from "./card-bill-calc.js";

const HEADER_SVG_NS = "http://www.w3.org/2000/svg";
const RING_R = 22, RING_LENGTH = 2 * Math.PI * RING_R;
const billDay = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const inDays = days => days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;

/* The words of the bill line. */
export function billText(bill) {
    if (bill.state === "clear") return `No bill due · next statement ${billDay(bill.statementDate)}`;
    if (bill.state === "overdue") return `Overdue ${rupees(bill.amount)}` + (bill.dueDate ? ` · was due ${billDay(bill.dueDate)}` : "");
    return `Next bill ${rupees(bill.amount)}` + (bill.dueDate ? ` · due ${inDays(bill.days)} (${billDay(bill.dueDate)})` : "");
}

/* The card's next bill (card-bill-calc.js), or null when it has no statement day. */
export function cardNextBill(card) {
    const today = isoDay(new Date());
    const { grouped, cycles } = cardCycles({ card, statementDay: cardStatementDays.get(card.id), dueDay: cardDueDays.get(card.id), transactions, today });
    return nextBill({ grouped, cycles, today });
}

/* One line under the card's balance, or null when the card has no statement day. The words and the mark carry the state; colour only helps. */
export function cardBillLine(card) {
    const bill = cardNextBill(card);
    if (!bill) return null;
    const mark = { overdue: "!", soon: "●", due: "●", clear: "✓" }[bill.state];
    return el("div", { className: `card-bill ${bill.state}` }, el("span", { className: "card-bill-mark", textContent: mark, ariaHidden: "true" }), el("span", { textContent: billText(bill) }));
}

const svgNode = (tag, attrs, text) => {
    const node = document.createElementNS(HEADER_SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
};

/* The ring of the limit used: green under 30 %, amber under 70 %, red from there (the thresholds the bar had), the percentage in the middle
   (whole by default, `digits` decimals when the exact figure is wanted). */
export function usageRing(used, key, digits = 0) {
    const ratio = Math.min(Math.max(used / 100, 0), 1);
    const level = used >= 70 ? "high" : used >= 30 ? "mid" : "low";
    const ring = svgNode("svg", { class: `use-ring ${level}`, viewBox: "0 0 56 56", width: 56, height: 56, role: "img", "aria-label": `${used.toFixed(1)}% of the limit used` });
    ring.append(svgNode("circle", { class: "track", cx: 28, cy: 28, r: RING_R }));
    if (ratio > 0) ring.append(svgNode("circle", { class: "arc" + (growsOnce(key) ? " grow" : ""), cx: 28, cy: 28, r: RING_R, transform: "rotate(-90 28 28)",
        "stroke-dasharray": `${(RING_LENGTH * ratio).toFixed(2)} ${RING_LENGTH.toFixed(2)}`, style: `--len:${(RING_LENGTH * ratio).toFixed(2)}` }));
    ring.append(svgNode("text", { class: "pct", x: 28, y: 32, "text-anchor": "middle" }, `${used.toFixed(digits)}%`));
    return ring;
}
