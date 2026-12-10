/* P1-3: the page and section titles take the normal text colour with a restrained lit rule, and the add-transaction + is an action (accent), not a loss (red).
   Dark and Light only; the Color theme keeps every one of these rules exactly as it was. These tests read the style sheets, as luminous-field.test.js does. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { css, light, dark, contrast } = require("./theme-vars");

const base = css("base.css");
const workspace = css("workspace.css");
const p13 = base.slice(base.indexOf(':root[data-theme="dark"] .brand h1'), base.indexOf(':root[data-theme="dark"] .brand, :root[data-theme="light"] .brand {'));   // P1-3 only (P1-4 follows)
const rules = [...p13.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));

test("P1-3 headings: title and section titles use the text colour in Dark and Light, and the Color theme is not mentioned", () => {
    assert.match(p13, /:root\[data-theme="dark"\] \.brand h1, :root\[data-theme="light"\] \.brand h1,\s*:root\[data-theme="dark"\] \.section-title, :root\[data-theme="light"\] \.section-title \{ color: var\(--color-text\); \}/);
    assert.doesNotMatch(p13, /data-theme="color"/);
    assert.match(base, /\.brand h1 \{[^}]*color: var\(--accent\);/, "the original rule, which the Color theme still uses, is unchanged");
    assert.match(base, /\.section-title \{[^}]*color: var\(--accent\);/);
});

test("P1-3 headings: no glow, no text-shadow, no gradient text, no size change", () => {
    assert.doesNotMatch(p13, /text-shadow|background-clip|-webkit-text-fill|filter|font-size|letter-spacing|animation|transition/);
});

test("P1-3 headings: the lit rules are the element's own background (no pseudo-element, no position, no extra layer), the padding they need comes off the margin, and they are removed in forced colours and increased contrast", () => {
    assert.doesNotMatch(p13, /::after|::before|(^|[\s;{])position\s*:|z-index|content\s*:/);
    const header = rules.find(r => /^:root\[data-theme="dark"\] header, :root\[data-theme="light"\] header$/.test(r.sel));
    assert.match(header.body, /padding-bottom: 8px; margin-bottom: 22px/);   // 8 + 22 = the 30px margin the header always had
    assert.match(header.body, /background-size: 100% 1px/);
    const title = rules.find(r => /^:root\[data-theme="dark"\] \.section-title, :root\[data-theme="light"\] \.section-title$/.test(r.sel) && /padding-bottom/.test(r.body));
    assert.match(title.body, /padding-bottom: 5px; margin-bottom: 9px/);      // 5 + 9 = the 14px margin a section title always had
    assert.match(title.body, /background-size: 28px 2px/);
    assert.match(base, /\.section-title \{[^}]*margin: 0 0 14px;/);
    assert.match(base, /header \{[^}]*margin-bottom: 30px;/);
    assert.match(p13, /\.panel-head \.section-title \{ padding-bottom: 4px; margin-bottom: -4px; \}/);   // cancels out in the heading row
    assert.match(p13, /@media \(forced-colors: active\), \(prefers-contrast: more\) \{\s*:root\[data-theme\] header, :root\[data-theme\] \.section-title \{ background-image: none; \} \}/);
});

test("P1-3 headings: the rules use only existing tokens (accent, violet, champagne) and no hex colours", () => {
    const rule = p13.slice(p13.indexOf(':root[data-theme="dark"] header {'));
    assert.doesNotMatch(rule, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    for (const t of ["--color-accent)", "--color-accent-2)", "--color-gold-fill)"]) assert.ok(p13.includes("var(" + t), t);
});

test("P1-3 headings: the title and the section titles stay readable on the page in both themes (text colour on the page, 4.5:1; large text 3:1)", () => {
    for (const [name, t] of [["dark", dark], ["light", light]]) {
        assert.ok(contrast(t["--color-text"], t["--color-bg"]) >= 7, name + " title on page");
        assert.ok(contrast(t["--color-text"], t["--color-surface"]) >= 7, name + " section title on a card");
    }
});

test("P1-3 add action: the + is the accent fill in Dark and Light, red only in the Color theme, and keeps its size, hover and focus", () => {
    assert.doesNotMatch(workspace.match(/\.cal-add \{[^}]*\}/)[0], /red-fill|#fff|color:/, "the base rule carries no colour, so .btn-primary (accent) applies, with its hover");
    assert.match(workspace, /:where\(:root\[data-theme="color"\]\) \.cal-add \{ background: var\(--red-fill\); border-color: var\(--red-fill\); color: var\(--color-on-accent\); \}/);
    const both = workspace.match(/:root\[data-theme="dark"\] \.cal-add, :root\[data-theme="light"\] \.cal-add \{([^}]*)\}/)[1];
    assert.doesNotMatch(both, /red|background/); assert.match(both, /border-color: var\(--color-accent-fill\)/);
    const dk = workspace.match(/(?:^|\n)\s*:root\[data-theme="dark"\] \.cal-add \{([^}]*)\}/)[1], lt = workspace.match(/(?:^|\n)\s*:root\[data-theme="light"\] \.cal-add \{([^}]*)\}/)[1];
    assert.match(dk, /var\(--edge-hi\)/); assert.match(dk, /var\(--glow-accent\)/);
    assert.match(lt, /var\(--glow-accent\)/); assert.doesNotMatch(lt, /--edge-hi/, "a white inner edge on a white card eats the top of the circle");
    assert.match(workspace, /\.cal-add \{ width: 38px; height: 38px;/);
});

test("P1-3 add action: the accent fill with white text meets 4.5:1 in both themes and is not the loss colour", () => {
    for (const [name, t] of [["dark", dark], ["light", light]]) {
        assert.ok(contrast(t["--color-on-accent"], t["--color-accent-fill"]) >= 4.5, name);
        assert.notEqual(t["--color-accent-fill"].toLowerCase(), t["--color-neg-fill"].toLowerCase());
    }
});
