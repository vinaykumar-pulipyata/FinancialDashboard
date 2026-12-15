const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

const SERIES = [
    { month: "2026-08", label: "Aug 2026", netWorth: 900, assets: 1000, liabilities: 100 },
    { month: "2026-09", label: "Sep 2026", netWorth: 1000, assets: 1150, liabilities: 150 },
    { month: "2026-10", label: "Oct 2026", netWorth: 1200, assets: 1300, liabilities: 100 },
];

test("the steps are the series' months, and a month's figures are the ones the graph draws", () => {
    const p = createPage().load("panels/time-calc.js");
    p.run(`var series = ${JSON.stringify(SERIES)}`);
    assert.deepEqual(p.run(`scrubSteps(series).map(s => s.key)`), ["2026-08", "2026-09", "2026-10"]);
    assert.deepEqual(p.run(`figuresAt(series, "2026-09")`), { total: 1000, assets: 1150, debt: 150 });
    assert.equal(p.run(`figuresAt(series, "2025-01")`), null);
    assert.equal(p.run(`monthEnd("2026-02")`), "2026-02-28");
    assert.equal(p.run(`monthEnd("2028-02")`), "2028-02-29");
});

test("a level's total at the end of a month is today's total less what moved it since", () => {
    const p = createPage().load("panels/level-trend-calc.js");
    p.run(`var bank = [{ id: 1, type: "BANK", balance: 1000, balanceInr: 1000 }];
           var tx = [{ date: "2026-12-05", amount: 300, fromAccountId: null, toAccountId: 1 }, { date: "2026-11-10", amount: 100, fromAccountId: 1, toAccountId: null }]`);
    assert.equal(p.run(`levelTotalAt(bank, tx, "2026-12-08", "2026-12-08")`), 1000, "today");
    assert.equal(p.run(`levelTotalAt(bank, tx, "2026-12-08", "2026-11-30")`), 700);
    assert.equal(p.run(`levelTotalAt(bank, tx, "2026-12-08", "2026-10-31")`), 800, "before the 100 left it: 700 + 100");
});

test("the scrubber moves the figures and the tiles to a month, says so, and the last step is today", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "panels/time-calc.js", "panels/time-scrubber.js");
    p.run(`var rendered = []; function renderSummary() { rendered.push("summary"); } function renderNetWorth() { rendered.push("graph"); } function renderAccounts() { rendered.push("accounts"); }
           var markerDrawn = false, tilesInPlace = false; function moveScrubMarker() { rendered.push("marker"); return markerDrawn; } function paintTilesAt() { rendered.push("tiles-in-place"); return tilesInPlace; }
           netWorthSeries = ${JSON.stringify(SERIES)}; initScrubbers()`);
    const box = p.node("nwScrub"), range = box.find(n => n.tag === "input")[0];
    assert.equal(range.attrs.max ?? range.max, "2", "three months, three steps");
    assert.equal(p.run(`timeTravel`), null);
    assert.equal(box.find(n => n.className === "scrub-when").length, 0, "no month label beside the slider: the timeline names it");
    assert.equal(range.attrs["aria-valuetext"], "Today", "a screen reader still hears the month");
    range.value = "1"; range.fire("input");
    assert.equal(p.run(`timeTravel`), "2026-09");
    assert.deepEqual(p.run(`rendered`), ["summary", "marker", "graph", "tiles-in-place", "accounts"], "nothing drawn yet (no graph, no tiles): each is drawn once");
    assert.equal(range.attrs["aria-valuetext"], "End of Sep 2026");
    assert.match(box.allText, /Health at a glance and Receivables show today/);
    assert.match(p.node("accountsScrub").allText, /open a level to see today's accounts/);
    assert.equal(box.find(n => n.className.includes("scrub-back")).length, 0, "no Back to today button: the slider is the way back");
    range.value = "2"; range.fire("input");
    assert.equal(p.run(`timeTravel`), null, "the last step is today");
    assert.equal(range.attrs["aria-valuetext"], "Today");
});

test("a month that leaves the data resets the scrubber", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "panels/time-calc.js", "panels/time-scrubber.js");
    p.run(`function renderSummary() {} function renderNetWorth() {} function renderAccounts() {}
           netWorthSeries = ${JSON.stringify(SERIES)}; initScrubbers(); setTimeTravel("2025-01"); renderScrubbers()`);
    assert.equal(p.run(`timeTravel`), null);
});

test("once in the past, a move only changes numbers: the graph keeps its drawing and the tiles keep their shape", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "panels/time-calc.js", "panels/time-scrubber.js");
    p.run(`var rendered = []; function renderSummary() { rendered.push("summary"); } function renderNetWorth() { rendered.push("graph"); } function renderAccounts() { rendered.push("accounts"); }
           function moveScrubMarker() { rendered.push("marker"); return true; } function paintTilesAt() { rendered.push("tiles-in-place"); return true; }
           netWorthSeries = ${JSON.stringify(SERIES)}; initScrubbers(); setTimeTravel("2026-08"); rendered = []`);
    const range = p.node("nwScrub").find(n => n.tag === "input")[0];
    range.value = "1"; range.fire("input");
    assert.deepEqual(p.run(`rendered`), ["summary", "marker", "tiles-in-place"], "no graph redraw, no tile redraw");
});

test("a flag tells the figures to skip the count-up while a move is drawn, and the other slider follows", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "panels/time-calc.js", "panels/time-scrubber.js");
    p.run(`var seen = []; function renderSummary() { seen.push(scrubbing); } function renderNetWorth() {} function renderAccounts() {}
           function moveScrubMarker() { return true; } function paintTilesAt() { return true; }
           netWorthSeries = ${JSON.stringify(SERIES)}; initScrubbers()`);
    const [nw, accounts] = [p.node("nwScrub").find(n => n.tag === "input")[0], p.node("accountsScrub").find(n => n.tag === "input")[0]];
    nw.value = "0"; nw.fire("input");
    assert.deepEqual(p.run(`seen`), [true], "scrubbing is on while the views are redrawn");
    assert.equal(p.run(`scrubbing`), false, "and off again after");
    assert.equal(accounts.value, "0", "the other slider follows");
});

test("a figure glides after its target: it closes part of the gap each frame, a new target changes the gap without a restart, and hidden text is never overwritten", () => {
    const p = createPage().load("core/constants.js", "core/util.js");
    p.run(`var queue = []; globalThis.requestAnimationFrame = fn => { queue.push(fn); return queue.length; }; globalThis.cancelAnimationFrame = id => { queue[id - 1] = null; };
           var runFrames = n => { for (let i = 0; i < n; i++) { const fn = queue.shift(); if (fn) fn(); } };
           var node = el("span"); var fmt = v => String(Math.round(v));
           glideTo(node, 100, fmt, 0)`);
    p.run(`runFrames(1)`);
    assert.equal(p.run(`node.textContent`), "28", "a quarter of the way after one frame");
    p.run(`glideTo(node, 0, fmt)`);   // dragged back before it arrived: no restart, the same glide turns round
    p.run(`runFrames(1)`);
    assert.equal(p.run(`node.textContent`), "20", "28 less a quarter of the new gap");
    p.run(`runFrames(40)`);
    assert.equal(p.run(`node.textContent`), "0", "it settles on the target");
    p.run(`glideTo(node, 50, fmt); runFrames(1); stopCount(node, "₹ ••••••"); runFrames(5)`);
    assert.equal(p.run(`node.textContent`), "₹ ••••••", "stopCount ends the glide: a masked amount stays masked");
});

test("with no animation frames, or when less motion is asked for, a figure takes its target at once", () => {
    const p = createPage().load("core/constants.js", "core/util.js");
    p.run(`var node = el("span"); glideTo(node, 70, v => "n" + v, 0)`);
    assert.equal(p.run(`node.textContent`), "n70");
});

test("the timeline is the scale under the slider, always there: the track holds the slider and the timeline, ticks per month with the year at each January, and a bubble", () => {
    const p = createPage().load("core/constants.js", "core/util.js", "core/state.js", "panels/time-calc.js", "panels/time-scrubber.js");
    const months = ["2025-11", "2025-12", "2026-01", "2026-02"].map((m, i) => ({ month: m, label: m, netWorth: 1, assets: 1, liabilities: 0 }));
    p.run(`function renderSummary() {} function renderNetWorth() {} function renderAccounts() {} function moveScrubMarker() { return true; } function paintTilesAt() { return true; }
           netWorthSeries = ${JSON.stringify(months)}; initScrubbers()`);
    const box = p.node("nwScrub");
    const track = box.find(n => n.className === "scrub-track")[0];
    assert.ok(track.find(n => n.tag === "input").length === 1 && track.find(n => n.className === "scrub-timeline").length === 1, "both are inside the track");
    assert.equal(box.find(n => n.className.split(" ")[0] === "scrub-tick").length, 4, "one tick per month");
    assert.deepEqual(box.find(n => n.className === "scrub-year").map(n => n.textContent), ["2025", "2026"], "a year label at the first month and at each January");
    assert.equal(box.find(n => n.className === "scrub-bubble")[0].textContent, "Today");
    assert.equal(track.find(n => n.className === "scrub-timeline")[0].attrs["aria-hidden"], "true", "decoration only");
});
