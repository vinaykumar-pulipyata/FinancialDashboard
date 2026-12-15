/* The little extras on an Accounts tile: a six-month sparkline of the level's total and a pill saying how it moved this month.
   The maths is in level-trend-calc.js; this file only words and draws it. */

import { rupees } from "../core/util.js";
import { levelTrend, sparkPoints } from "./level-trend-calc.js";

const SPARK_NS = "http://www.w3.org/2000/svg";
const OWED_TYPES = new Set(["DEBT", "CREDIT_CARD"]);

/* What the tile adds for a level, or null (a level of money owed to you has no transactions of its own, and an empty level has nothing to show).
   accounts are the ones the tile's total counts. */
export function tileTrend(accounts, transactions, today) {
    if (accounts.length === 0 || accounts.some(a => a.type === "RECEIVABLE")) return null;
    const trend = levelTrend(accounts, transactions, today, 6);
    const owed = accounts.every(a => OWED_TYPES.has(a.type));
    const amount = rupees(Math.abs(trend.change));
    let text, tone;
    if (Math.abs(trend.change) < 0.005) { text = "no change this month"; tone = "flat"; }
    else if (owed) { text = trend.change < 0 ? `▼ ${amount} less owed this month` : `▲ ${amount} more owed this month`; tone = trend.change < 0 ? "good" : "bad"; }
    else { text = `${trend.change > 0 ? "▲" : "▼"} ${amount} this month`; tone = trend.change > 0 ? "good" : "bad"; }
    return { ...trend, text, tone };
}

/* The sparkline: a line in the tile's text colour, no axis, no numbers (the pill and the total say those). */
export function levelSpark(points) {
    const line = sparkPoints(points);
    if (!line) return null;
    const svg = document.createElementNS(SPARK_NS, "svg");
    svg.setAttribute("class", "lt-spark");
    svg.setAttribute("viewBox", "0 0 88 26");
    svg.setAttribute("width", "88");
    svg.setAttribute("height", "26");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const poly = document.createElementNS(SPARK_NS, "polyline");
    poly.setAttribute("points", line);
    svg.append(poly);
    return svg;
}
