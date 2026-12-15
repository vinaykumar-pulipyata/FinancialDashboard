/* Health at a glance: three small rings at the left of the Net worth figures (Emergency Fund cover, budgets on track, debt paid back).
   They show months, counts and percentages, never an amount, so the eye that hides the figures does not need to touch them.
   Each ring is a labelled picture (role "img") and the same words are written beside it. */

import { accounts, allCategories, budgets, debtEmis, emergencyFund, transactions } from "../core/state.js";
import { rupeeTransactions } from "../core/currency.js";
import { $, el, growsOnce, isoDay } from "../core/util.js";
import { svgEl } from "./charts.js";
import { budgetHealth, debtHealth, emergencyHealth } from "./health-calc.js";

const R = 22, CIRCUMFERENCE = 2 * Math.PI * R;

function ring(h) {
    const svg = svgEl("svg", { class: `health-ring ${h.state}`, viewBox: "0 0 56 56", width: 56, height: 56, role: "img",
        "aria-label": `${h.title}: ${h.value}, ${h.sub}` });
    svg.append(svgEl("circle", { class: "track", cx: 28, cy: 28, r: R }));
    if (h.ratio > 0) {
        const arc = svgEl("circle", { class: "arc" + (growsOnce("health-" + h.key) ? " grow" : ""), cx: 28, cy: 28, r: R, transform: "rotate(-90 28 28)",
            "stroke-dasharray": `${(CIRCUMFERENCE * h.ratio).toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`, style: `--len:${(CIRCUMFERENCE * h.ratio).toFixed(2)}` });
        svg.append(arc);
    }
    return svg;
}

export function renderHealth() {
    const box = $("nwHealth");
    if (!box) return;
    const gauges = [emergencyHealth(emergencyFund), budgetHealth(budgets, rupeeTransactions(), allCategories, isoDay(new Date())),
        debtHealth(accounts, transactions, debtEmis)];
    box.replaceChildren(el("h3", { className: "health-title", id: "nwHealthTitle", textContent: "Health at a glance" }),
        el("ul", { className: "health-list" }, ...gauges.map(h => el("li", { className: "health-item " + h.state },
            ring(h),
            el("div", { className: "health-text" },
                el("span", { className: "health-name", textContent: h.title }),
                el("span", { className: "health-value", textContent: h.value }),
                el("span", { className: "health-sub", textContent: h.sub }))))));
}
