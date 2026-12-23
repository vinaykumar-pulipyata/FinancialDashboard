/* Credit card stats, shown by the "Monthly spending" button under a card's row in the Accounts view (the other face is its statement
   cycles): three figures (the total, the monthly average, the busiest month), how this month compares with last month, a line graph of what
   was spent in each of the last 12 calendar months (an average line, the busiest and the latest month labelled, hover or focus any month),
   and a table of the same figures with the change from the month before. The maths is in card-stats-calc.js. */

import { transactions } from "../core/state.js";
import { hideTooltip, showTooltip, showTooltipAt } from "../core/tooltip.js";
import { el, isoDay, rupees } from "../core/util.js";
import { svgEl } from "./charts.js";
import { cardMonthlySpend, cardSpendSummary } from "./card-stats-calc.js";
import { compactRupees, niceTicks } from "./net-worth.js";
import { monthShort } from "./period-filter.js";

const W = 600, H = 210, LEFT = 52, RIGHT = 16, TOP = 22, BOTTOM = 26;

const statMonth = key => `${monthShort(key)} ${key.slice(2, 4)}`;

/* "▲ 12% more than Sep 26" / "▼ ₹500 less than Sep 26": the arrow and the words say it, the colour only helps (more spending is the one to watch). */
export function changeText(summary, points) {
    if (summary.change === null) return { text: "First month on record", tone: "flat" };
    const before = statMonth(points[points.length - 2].key);
    if (summary.change === 0) return { text: `Same as ${before}`, tone: "flat" };
    const amount = summary.changePct === null ? rupees(Math.abs(summary.change)) : `${Math.abs(summary.changePct)}%`;
    return summary.change > 0 ? { text: `▲ ${amount} more than ${before}`, tone: "up" } : { text: `▼ ${amount} less than ${before}`, tone: "down" };
}

/* The line graph as an SVG: a grid with rupee ticks, a soft wash under the line, the line, a dashed average, and one focusable column per
   month with a crosshair and a dot that appear on hover or focus and the tooltip of the shared chart tip. */
export function spendGraph(points, average) {
    const svg = svgEl("svg", { class: "cs-graph", viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Monthly spending on this card, one point a month" });
    const { ticks, max: top } = niceTicks(0, Math.max(...points.map(p => p.spent), 1));
    const plotW = W - LEFT - RIGHT, plotH = H - TOP - BOTTOM, floor = TOP + plotH;
    const x = i => LEFT + (points.length === 1 ? plotW / 2 : plotW * i / (points.length - 1));
    const y = v => TOP + plotH - plotH * v / (top || 1);
    for (const tick of ticks) {
        svg.append(svgEl("line", { class: "cs-grid", x1: LEFT, x2: W - RIGHT, y1: y(tick), y2: y(tick) }));
        svg.append(svgEl("text", { class: "cs-tick", x: LEFT - 6, y: y(tick) + 4, "text-anchor": "end" }, compactRupees(tick)));
    }
    const every = Math.ceil(points.length / 6);   // about six month names, so they never touch
    points.forEach((p, i) => { if (i % every === 0 || i === points.length - 1) svg.append(svgEl("text", { class: "cs-tick", x: x(i), y: H - 8, "text-anchor": "middle" }, statMonth(p.key))); });
    const line = points.map((p, i) => `${x(i)} ${y(p.spent)}`);
    if (points.length > 1) {
        svg.append(svgEl("path", { class: "cs-area", d: `M${x(0)} ${floor} L${line.join(" L")} L${x(points.length - 1)} ${floor} Z` }));
        svg.append(svgEl("path", { class: "cs-line", pathLength: "1", d: "M" + line.join(" L") }));
    }
    svg.append(svgEl("line", { class: "cs-avg", x1: LEFT, x2: W - RIGHT, y1: y(average), y2: y(average) }));
    svg.append(svgEl("text", { class: "cs-avg-label", x: W - RIGHT, y: y(average) - 5, "text-anchor": "end" }, `average ${compactRupees(average)}`));

    const peak = points.reduce((best, p, i) => p.spent > points[best].spent ? i : best, 0), lastIndex = points.length - 1;
    const slot = points.length === 1 ? plotW : plotW / (points.length - 1);
    points.forEach((p, i) => {
        const g = svgEl("g", { class: "cs-col", tabindex: "0", "aria-label": `${statMonth(p.key)}, ${rupees(p.spent)} spent` });
        const tip = { value: rupees(p.spent), name: `Spent in ${statMonth(p.key)}`,
            notes: [i === lastIndex ? "The month so far" : p.spent > average ? `${rupees(p.spent - average)} above the average` : p.spent < average ? `${rupees(average - p.spent)} below the average` : "Right on the average"] };
        g.append(svgEl("line", { class: "cs-cross", x1: x(i), x2: x(i), y1: TOP - 6, y2: floor }));
        g.append(svgEl("circle", { class: "cs-dot" + (i === lastIndex || i === peak ? " keep" : ""), cx: x(i), cy: y(p.spent), r: 4 }));
        if (i === peak || i === lastIndex) g.append(svgEl("text", { class: "cs-value", x: x(i), y: y(p.spent) - 10,
            "text-anchor": i === 0 ? "start" : i === lastIndex ? "end" : "middle" }, compactRupees(p.spent)));
        const left = Math.max(x(i) - slot / 2, 0);
        g.append(svgEl("rect", { class: "cs-hit", x: left, y: 0, width: Math.min(slot, W - left), height: H }));
        g.addEventListener("pointermove", e => showTooltip(tip, e.clientX, e.clientY));
        g.addEventListener("pointerleave", hideTooltip);
        g.addEventListener("focus", () => showTooltipAt(g, tip));
        g.addEventListener("blur", hideTooltip);
        svg.append(g);
    });
    return svg;
}

/* One figure: a small label over a number. */
const figure = (label, value, note) => el("div", { className: "cs-fig" },
    el("div", { className: "cs-fig-label", textContent: label }), el("div", { className: "cs-fig-value", textContent: value }),
    el("div", { className: "cs-fig-note", textContent: note }));

/* The monthly spending face of one credit card. */
export function cardStatsFace(card) {
    const block = el("div", { className: "cs-block" });
    const points = cardMonthlySpend({ card, transactions, today: isoDay(new Date()) });
    const summary = cardSpendSummary(points);
    if (!summary) {
        block.append(el("div", { className: "cc-none", textContent: "Nothing has been spent on this card yet. Once it has been, each month shows here." }));
        return block;
    }
    const change = changeText(summary, points);
    const months = `${points.length} ${points.length === 1 ? "month" : "months"}`;
    const main = el("div", { className: "cs-main" });
    main.append(el("div", { className: "cs-figs" },
        figure("Spent", rupees(summary.total), `in ${months}`),
        figure("Monthly average", rupees(summary.average), `over ${months}`),
        figure("Busiest month", statMonth(summary.topKey), rupees(summary.topSpent))));
    main.append(el("div", { className: "cs-change " + change.tone },
        el("strong", { textContent: `${statMonth(summary.latestKey)} so far ${rupees(summary.latestSpent)}` }), el("span", { textContent: change.text })));
    main.append(el("div", { className: "cs-chart" }, spendGraph(points, summary.average)));
    block.append(main);

    const table = el("table", { className: "cs-table" }, el("thead", {}, el("tr", {},
        el("th", { textContent: "Month" }), el("th", { className: "num", textContent: "Spent" }), el("th", { className: "num", textContent: "Change" }))));
    const body = el("tbody");
    for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i], before = i > 0 ? points[i - 1].spent : null, diff = before === null ? null : p.spent - before;
        body.append(el("tr", { className: p.key === summary.topKey ? "cs-top" : "" }, el("td", { textContent: statMonth(p.key) }),
            el("td", { className: "num", textContent: rupees(p.spent) }),
            el("td", { className: "num cs-diff " + (diff === null || diff === 0 ? "flat" : diff > 0 ? "up" : "down"),
                textContent: diff === null ? "–" : diff === 0 ? "same" : `${diff > 0 ? "▲" : "▼"} ${rupees(Math.abs(diff))}` })));
    }
    table.append(body);
    block.append(el("div", { className: "cs-side" }, table));
    return block;
}
