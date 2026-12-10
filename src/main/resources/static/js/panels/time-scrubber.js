/* The time scrubber: a slider with one step per month of history, below Health at a glance in the Net worth view and above the tiles in the Accounts view.
   Moving it takes the Net worth figures and graph marker, and the Accounts tile totals, back to the end of that month; the last step is today. It is
   read-only: it changes what is shown, never data, and a reload starts at today again.
   Built to feel like a physical slider: the handle is native and is never written to while it is dragged; a move is applied at most once per frame (the
   latest one); the figures take the new number at once with no count-up; the graph keeps its drawing and only its marker moves; the tiles keep their
   shape and only their totals change. Only entering or leaving the past redraws a view, once. */

import { netWorthSeries, setScrubbing, setTimeTravel, timeTravel } from "../core/state.js";
import { $, el } from "../core/util.js";
import { paintTilesAt, renderAccounts } from "./accounts.js";
import { moveScrubMarker, renderNetWorth } from "./net-worth.js";
import { renderSummary } from "./summary.js";
import { scrubSteps } from "./time-calc.js";

const SCRUB_BOXES = ["nwScrub", "accountsScrub"];
const scrubbers = [];   // { box, range, note, ticks, bubble, signature }
let pendingStep = null, frame = 0;

function scrubIndex(steps) {
    const i = timeTravel == null ? -1 : steps.findIndex(s => s.key === timeTravel);
    return i < 0 ? steps.length - 1 : i;
}

/* Move every view to step i (the last step is today). `from` is the slider being dragged: it is left alone. */
function scrubTo(i, from = null) {
    const steps = scrubSteps(netWorthSeries);
    setTimeTravel(i >= steps.length - 1 || i < 0 ? null : steps[i].key);
    setScrubbing(true);
    try {
        renderSummary();                                  // the figures: text only
        if (!moveScrubMarker()) renderNetWorth();         // the graph: one line and one ring (a full draw only when none is drawn)
        if (!paintTilesAt()) renderAccounts();            // the tiles: totals glide in place (a redraw only when no tile is on show)
    } finally {
        setScrubbing(false);
    }
    renderScrubbers(from);
}

/* Apply the latest move once per frame, however many input events came in. */
function scrubSoon(i, from) {
    pendingStep = { i, from };
    if (frame) return;
    const run = () => { frame = 0; const { i, from } = pendingStep; pendingStep = null; scrubTo(i, from); };
    if (typeof requestAnimationFrame === "function") frame = requestAnimationFrame(run); else run();
}

function buildScrubber(box) {
    const range = el("input", { type: "range", className: "scrub-range", min: "0", max: "0", step: "1", value: "0", id: box.id + "Range" });
    const ticks = el("div", { className: "scrub-ticks" });
    const bubble = el("span", { className: "scrub-bubble" });
    const timeline = el("div", { className: "scrub-timeline", ariaHidden: "true" }, ticks, bubble);   // decoration for the pointer; the slider speaks for itself
    timeline.setAttribute("aria-hidden", "true");
    const track = el("div", { className: "scrub-track" }, range, timeline);   // the timeline is the scale under the slider: it takes height, never width
    const note = el("span", { className: "scrub-note" });
    box.append(el("label", { className: "scrub-label", htmlFor: range.id, textContent: "Time" }), track, note);
    const s = { box, range, note, ticks, bubble, signature: "" };
    range.addEventListener("input", () => { showBubble(s, Number(range.value)); scrubSoon(Number(range.value), range); });
    // While the handle is held the bubble names the month being dragged, wherever the pointer wanders.
    track.addEventListener("pointerdown", () => {
        track.classList.add("dragging");
        const release = () => { track.classList.remove("dragging"); window.removeEventListener("pointerup", release); window.removeEventListener("pointercancel", release); };
        window.addEventListener("pointerup", release);
        window.addEventListener("pointercancel", release);
    });
    track.addEventListener("pointermove", e => {   // hovering names the month under the pointer
        const steps = scrubSteps(netWorthSeries);
        if (steps.length < 2 || track.classList.contains("dragging")) return;
        const r = range.getBoundingClientRect(), inset = 8;   // half the handle: its centre never reaches the ends
        const f = Math.min(1, Math.max(0, (e.clientX - r.left - inset) / Math.max(1, r.width - 2 * inset)));
        showBubble(s, Math.round(f * (steps.length - 1)));
    });
    track.addEventListener("pointerleave", () => showBubble(s, Number(range.value)));
    scrubbers.push(s);
}

/* The bubble over the timeline names step i and sits above it. */
function showBubble(s, i) {
    const steps = scrubSteps(netWorthSeries);
    if (steps.length < 2) return;
    const last = steps.length - 1, k = Math.min(Math.max(i, 0), last);
    s.bubble.textContent = k === last ? "Today" : steps[k].label;
    s.bubble.setAttribute("style", `--p:${k / last}`);
}

/* One tick per month and the year at each January (and at the first month). Drawn again only when the months change. */
function paintTimeline(s, steps) {
    const signature = steps.map(x => x.key).join(",");
    if (s.signature === signature) return;
    s.signature = signature;
    const last = Math.max(steps.length - 1, 1);
    s.ticks.replaceChildren(...steps.flatMap((step, i) => {
        const january = step.key.endsWith("-01") || i === 0;
        const tick = el("span", { className: "scrub-tick" + (january ? " year" : "") });
        tick.setAttribute("style", `--p:${i / last}`);
        if (!january) return [tick];
        const year = el("span", { className: "scrub-year", textContent: step.key.slice(0, 4) });
        year.setAttribute("style", `--p:${i / last}`);
        return [tick, year];
    }));
}

/* Say where each control is. Called after every data load and every move; it never rebuilds a slider, and it never writes to the one being dragged. */
export function renderScrubbers(dragged = null) {
    const steps = scrubSteps(netWorthSeries);
    if (timeTravel != null && !steps.some(s => s.key === timeTravel)) setTimeTravel(null);   // the month is gone from the data
    const i = scrubIndex(steps), past = timeTravel != null && steps.length > 0;
    const max = String(Math.max(steps.length - 1, 0));
    for (const s of scrubbers) {
        s.box.classList.toggle("hidden", steps.length < 2);
        if (s.range.max !== max) s.range.max = max;
        if (s.range !== dragged && s.range.value !== String(i)) s.range.value = String(i);
        const label = steps.length ? (past ? `End of ${steps[i].label}` : "Today") : "";
        s.range.setAttribute("aria-valuetext", label);
        paintTimeline(s, steps);
        if (s.range !== dragged) showBubble(s, i);
        const note = past
            ? (s.box.id === "nwScrub" ? "Assets, Debt and the graph show the month picked on the slider. Health at a glance and Receivables show today."
                : "Tile totals show the month picked on the slider; open a level to see today's accounts.")
            : "";
        if (s.note.textContent !== note) s.note.textContent = note;
        s.box.classList.toggle("is-past", past);
    }
}

export function initScrubbers() {
    for (const id of SCRUB_BOXES) { const box = $(id); if (box) buildScrubber(box); }
    renderScrubbers();
}
