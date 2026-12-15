/* P1-4: the Calendar screen: glass rail (T2), glass dock (T1), month band (T1 without blur), lit stage (T3), cells, one-line header. Dark and Light only; the Color theme keeps
   every old rule. These tests read the style sheets and the page files, as luminous-field.test.js does. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { css, own, light, dark, contrast } = require("./theme-vars");

const { stripColorTwins } = require("./css-dark-light");
const read = f => { const text = fs.readFileSync(path.join(STATIC, f), "utf8"); return f.endsWith(".css") ? stripColorTwins(text) : text; };
const cal = css("calendar.css"), rem = css("reminders.css"), rail = css("header-menu.css"), ws = css("workspace.css"), base = css("base.css");
const p14 = {
    calendar: cal.slice(cal.indexOf(':root[data-theme="dark"] .cal-band, :root[data-theme="light"] .cal-band {')),
    reminders: rem.slice(rem.indexOf(':root[data-theme="dark"] .reminder-bar, :root[data-theme="light"] .reminder-bar { gap: 8px')),
    rail: rail.slice(rail.indexOf(':root[data-theme="dark"] .side-menu, :root[data-theme="light"] .side-menu {')),
    header: base.slice(base.indexOf(':root[data-theme="dark"] .brand, :root[data-theme="light"] .brand {')),
};

test("P1-4: no new rule reaches the Color theme: every selector is Dark/Light-scoped, :where-free and never names color", () => {
    for (const [name, text] of Object.entries(p14)) {
        assert.doesNotMatch(text, /data-theme="color"/, name);
        const selectors = [...text.replace(/\/\*.*?\*\//gs, "").matchAll(/(?:^|[}\n])\s*([^{}@]+?)\s*\{/g)].map(m => m[1]);
        const exempt = /^(from|to|\d+%|\.menu-group-toggle \.side-glyph|\.mark-icon)$/;   // these only unwrap or HIDE the new drawn icon outside Dark and Light
        for (const sel of selectors.filter(s => !exempt.test(s.trim()))) for (const part of sel.split(/,(?![^(]*\))/).filter(p => !exempt.test(p.trim()))) assert.match(part.trim(), /^:root\[data-theme="(dark|light)"\]/, name + ": " + part.trim());
    }
});

test("P1-4: the components carry the tier classes: rail T2, dock T1, band T1, stage T3, and the stage class follows the view", () => {
    assert.match(read("Dashboard.html"), /<nav class="side-menu tier-glass-float"/);
    assert.match(read("Dashboard.html"), /class="reminder-bar tier-glass-hero hidden" id="remindersBar"/);
    assert.match(read("panels/calendar.html"), /<div class="cal-band tier-glass-hero">/);
    assert.match(read("panels/workspace.html"), /class="panel ws-card tier-solid-lit" id="wsCard"/);
    assert.match(read("js/panels/workspace.js"), /\$\("wsCard"\)\?\.classList\.toggle\("tier-solid-lit", view === "calendar"\)/);
});

test("P1-4R5: blur is limited: only the fixed rail blurs; the scrolling dock, the band and the days do not (measured: the dock blur dropped frames in paired scroll runs)", () => {
    assert.match(p14.calendar, /\.cal-band[^{]*\{[^}]*backdrop-filter: none/);
    assert.doesNotMatch(p14.calendar.replace(/backdrop-filter: none/g, ""), /backdrop-filter|blur\(/, "calendar.css");
    assert.match(p14.reminders, /\.reminder-bar \{ -webkit-backdrop-filter: none; backdrop-filter: none; \}/, "never the dock itself");
    assert.doesNotMatch(p14.reminders, /blur\(|isolation: isolate|reminder-bar::before/, "no blur and no backing layer in reminders.css");
    assert.match(p14.rail, /\.side-menu \{[^}]*backdrop-filter: blur\(var\(--glass-blur\)\) saturate\(1\.6\)/);
    // fallbacks: the glass overrides live inside a query that excludes increased contrast, forced colours and reduced transparency
    for (const text of [p14.reminders, p14.rail]) assert.match(text, /@media \(prefers-contrast: no-preference\) and \(not \(forced-colors: active\)\) and \(not \(prefers-reduced-transparency: reduce\)\)/);
});

test("P1-4: the dock keeps the page order of its four compartments (no CSS order), and at 1024 only the two long lists take two rows", () => {
    assert.doesNotMatch(rem, /(^|[;{\s])order\s*:/);
    const block = p14.reminders.slice(p14.reminders.indexOf("@media (min-width: 900px) and (max-width: 1100px)"));
    assert.match(block, /grid-row: span 2/);
    assert.match(block, /reminder-panel-reminders[\s\S]*reminder-panel-recurring/);
    assert.doesNotMatch(block, /grid-column\s*:/, "placement stays automatic, so the visual order is the page order");
    const js = read("js/panels/reminders.js");
    const order = ["bills", "reminders", "recurring"].map(k => js.indexOf(`key: "${k}"`));
    assert.ok(order.every(i => i >= 0) && order[0] < order[1] && order[1] < order[2], "panel order in the code");
});

test("P1-4: In, Out and Net keep their order and meaning; Net is the one lit cell; income and expense keep their existing colours", () => {
    const js = read("js/panels/calendar.js");
    assert.ok(js.indexOf('className: "in"') < js.indexOf('className: "out"') && js.indexOf('className: "out"') < js.indexOf('className: "net"'));
    assert.match(js, /el\("span", \{ className: "net" \}, "Net ", el\("strong", \{ textContent: \(tin - tout < 0 \? "−" : ""\) \+ rupees\(Math\.abs\(tin - tout\)\)/);
    assert.match(cal, /\.cal-totals \.in strong \{ color: var\(--green\); \}/);
    assert.match(cal, /\.cal-totals \.out strong \{ color: var\(--red\); \}/);
    assert.doesNotMatch(p14.calendar, /\.cal-totals-row > span\.(in|out)[^{]*\{[^}]*color:/, "no new colour on In or Out");
    const html = read("panels/calendar.html");
    assert.ok(html.indexOf('class="panel-head"') < html.indexOf('id="calModes"') && html.indexOf('id="calModes"') < html.indexOf('id="calTotals"'), "DOM order: title and arrows, mode chips, totals");
});

test("P1-4: the view buttons keep their names (no icon-only tabs), the header keeps its type sizes and order, and nothing is hidden", () => {
    const html = read("panels/workspace.html");
    for (const name of ["Calendar", "Transactions", "Budgets", "Spending Review", "Stats", "Accounts", "Net worth"]) assert.ok(html.includes(name), name);
    const brandRules = p14.header.slice(0, p14.header.indexOf("@media (min-width: 900px)"));
    assert.doesNotMatch(brandRules, /font-size|display: none|visibility/);
    assert.match(p14.header, /\.brand \{ display: flex; align-items: baseline; flex-wrap: wrap;/);
    for (const text of Object.values(p14)) assert.doesNotMatch(text.replace(/@media \(prefers-contrast: more\), \(forced-colors: active\) \{[^}]*\{[^}]*\}\s*\}/g, "").replace(/[^{}]*::after \{ display: none; \}/g, "").replace(/[^{}]*\.side-glyph \{ display: none; \}/g, "").replace(/[^{}]*\.mark[^{}]*\{ display: none; \}/g, ""), /display: none|visibility: hidden/, "no information is hidden (only decorative rims go)");
});

test("P1-4: today and the selected day are marked by more than colour (a filled number, a ring) and the number text has 4.5:1", () => {
    for (const [name, t] of [["dark", dark], ["light", light]]) assert.ok(contrast(t["--color-on-accent"], t["--color-accent-fill"]) >= 4.5, name);
    assert.match(p14.calendar, /\.cal-cell\.selected \{[^}]*0 0 0 1px var\(--color-accent\)/);
    assert.match(p14.calendar, /light"\] \.cal-cell\.today \.cal-num \{ background: var\(--color-accent-fill\); color: var\(--color-on-accent\); box-shadow: 0 0 0 2px var\(--color-gold-fill\)/);
});

test("P1-4: motion is limited to short transitions and one short entrance (the rail flyout), all inside the reduced-motion guard; nothing animates continuously", () => {
    const keyframes = Object.values(p14).join("\n").match(/@keyframes [\w-]+/g) || [];
    assert.deepEqual(keyframes, ["@keyframes flyout-in"], "one entrance only");
    const rail = p14.rail; const at = rail.indexOf("@keyframes flyout-in");
    assert.ok(rail.lastIndexOf("@media (prefers-reduced-motion: no-preference)", at) > rail.lastIndexOf("\n}\n", at), "the entrance is inside the guard");
    assert.doesNotMatch(Object.values(p14).join("\n"), /infinite/);
    for (const text of Object.values(p14)) for (const m of text.matchAll(/transition\s*:/g)) {
        const before = text.slice(0, m.index); assert.ok(/reduced-motion: no-preference\) \{[^]*$/.test(before), "transition outside the guard");
    }
});

test("P1-4R4: marks are drawn icons: iconMark and markedLabel take an icon name, the Calendar's note and reminder marks use them, and the Calendar heading carries its own drawn icon", () => {
    const util = read("js/core/util.js");
    assert.match(util, /export function iconMark\(name\)/); assert.match(util, /export function markedLabel\(name, text\)/);
    assert.doesNotMatch(util, /emojiMark|MARK_ICONS/, "the emoji half of the mark is gone");
    assert.match(read("js/panels/calendar.js"), /className: "cal-note", title:.*\}, iconMark\("pencil"\)\)/);
    assert.match(read("js/panels/calendar.js"), /className: "cal-remind", title:.*\}, iconMark\("bell"\)\)/);
    assert.match(read("js/panels/reminders.js"), /markedLabel\(icon, main\)/); assert.match(read("js/panels/reminders.js"), /markedLabel\("target", a\.name\)/);
    assert.match(read("panels/calendar.html"), /<h2 class="section-title"><svg class="icon mark-icon"[^>]*><use href="#i-calendar"\/><\/svg> Calendar<\/h2>/);
    assert.match(cal, /\.mark-icon \{ display: inline-block; vertical-align: -3px; \}/);
});

test("P1-4R4: the glass is made of optical layers and of light behind it: specular top, reflection bands, refracted lower edge, bright inner edge and outer contact line; the field's streaks cross the dock's top and bottom edges", () => {
    const dock = p14.reminders.slice(p14.reminders.lastIndexOf(':root[data-theme="dark"] .reminder-bar {'));
    for (const theme of ["dark", "light"]) {
        const rule = dock.match(new RegExp(':root\\[data-theme="' + theme + '"\\] \\.reminder-bar \\{([^}]*)\\}'))[1];
        assert.equal((rule.match(/linear-gradient\(/g) || []).length, theme === "dark" ? 4 : 3, theme + ": top specular, diagonal reflection, lower-edge refraction (Dark adds a deeper lower body)");
        assert.match(rule, /inset 0 1px 0/); assert.match(rule, /inset 0 -1px 0/); assert.match(rule, /0 0 0 1px/);
    }
    const field = [own.light["--field-dark"], own.light["--field-light"]];
    for (const f of field) { assert.match(f, /at 54% 176px/, "a streak across the dock's top edge"); assert.match(f, /at 72% 462px/, "a streak across the dock's bottom edge"); }
    assert.match(p14.calendar, /\.cal-band \{\s*background:\s*linear-gradient\(180deg/, "the band shares the recipe");
});

test("P1-4R5: a skip link is the first thing in the page, the page has one main landmark that it points to, and the dock is a named region (not a live status)", () => {
    const shell = read("Dashboard.html");
    assert.ok(shell.indexOf('<a class="skip-link" href="#main">') > shell.indexOf("<body>") && shell.indexOf('<a class="skip-link"') < shell.indexOf('id="dashboardContainer"'));
    assert.equal((shell.match(/<main\b/g) || []).length, 1);
    assert.match(shell, /<main id="main" tabindex="-1">/);
    assert.match(shell, /id="remindersBar" aria-label="Coming up"/);
    assert.doesNotMatch(shell, /id="remindersBar"[^>]*role="status"/);
    assert.match(read("css/utilities.css"), /\.skip-link:focus/);
});

test("P1-4R5: the page does not move while it loads: the sidebar state is set from the first paint and the backup bar is drawn before the page appears", () => {
    assert.match(read("js/core/theme.js"), /applySidebarEarly/);
    const app = read("js/app.js");
    assert.ok(app.indexOf("const backupBar = loadBackupStatus()") < app.indexOf("await loadAllData();") && app.indexOf("await backupBar;") > app.indexOf("await loadAllData();") && app.indexOf("await backupBar;") < app.indexOf("showDashboard();"));
});

test("P1-4R5: worst-case dock content: a long 'when' text wraps inside its own width, and a tall compartment scrolls inside itself", () => {
    const css = read("css/reminders.css");
    assert.match(css, /\.ri-when, :root\[data-theme="light"\] \.ri-when \{ white-space: normal; max-width: 9\.5em/);
    assert.match(css, /\.reminder-panel \{ max-height: min\(46vh, 24rem\); overflow-y: auto/);
    assert.match(css, /reminder-panel-budgets \.ri-when[^}]*max-width: 7\.6em/);
});
