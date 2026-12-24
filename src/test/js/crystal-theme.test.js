/* The Crystal Glass theme IS the light theme: data-theme="light" plus data-skin="crystal". These tests check the switch (theme.js), that
   it only sets tokens (no layout rule), and that its colours keep the contrast the other themes keep. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");
const { css, block, variables, own, contrast } = require("./theme-vars");

const page = options => createPage(options).load("core/theme.js");
const skin = p => p.run("document.documentElement.dataset.skin");
const theme = p => p.run("document.documentElement.dataset.theme");

test("the light theme is Crystal Glass: data-theme light with the crystal skin; Dark and Color take the skin off", () => {
    const p = page({ darkSystem: true });
    p.run("initTheme()");
    p.node("theme-dark").fire("click");
    assert.equal(skin(p), undefined, "Night has no skin");
    p.node("theme-light").fire("click");
    assert.equal(theme(p), "light");
    assert.equal(skin(p), "crystal");
    assert.equal(p.stored("theme"), "light");
    assert.equal(p.node("theme-light").attrs["aria-pressed"], "true");
    p.node("theme-color").fire("click");
    assert.equal(theme(p), "color");
    assert.equal(skin(p), undefined);
    p.node("theme-dark").fire("click");
    assert.equal(skin(p), undefined);
});

test("Snow is the default, on any computer; a saved 'crystal' from the days it had its own button also means it", () => {
    for (const darkSystem of [false, true]) {
        const system = page({ darkSystem });
        assert.equal(theme(system), "light", "dark computer: " + darkSystem);
        assert.equal(skin(system), "crystal");
    }
    const old = page({ darkSystem: true, savedTheme: "crystal" });
    assert.equal(theme(old), "light");
    assert.equal(skin(old), "crystal");
});

const crystal = css("crystal-theme.css");
const vars = variables(block(crystal, ':root[data-skin="crystal"]'));
const get = name => vars[name] || own.light[name];

test("the Crystal Glass sheet is loaded and the menu has its button", () => {
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    assert.match(html, /href="css\/crystal-theme\.css"/);
    assert.match(html, /id="theme-light"[^>]*title="Snow"/, "the light theme button is named Snow (its look is Crystal Glass)");
    assert.doesNotMatch(html, /id="theme-crystal"/, "no separate button");
    assert.ok(html.indexOf("css/color-theme.css") < html.indexOf("css/crystal-theme.css"), "it loads after the other themes");
});

test("the brief's foundation, accent and chart colours are the ones set", () => {
    const expect = { "--color-bg": "#F4F7FB", "--color-surface": "#FFFFFF", "--color-surface-sunken": "#EDF2F7", "--color-text": "#172033",
        "--color-border": "#E2E8F0", "--color-focus": "#438BCB", "--color-pos-fill": "#16865C", "--color-pos-soft": "#E5F7EF", "--color-neg-soft": "#FFF0EF",
        "--color-warn-soft": "#FFF5E5", "--series": "#78BDF7", "--series-div": "#65CFAE", "--series-value": "#B7A8F5", "--axis": "#8492A6" };
    for (const [name, value] of Object.entries(expect)) assert.equal(vars[name], value, name);
});

test("text, accent and status colours are readable (4.5:1) on the page, the card and the soft surfaces", () => {
    for (const surface of ["--color-bg", "--color-surface", "--color-surface-sunken", "--color-accent-soft"]) {
        for (const token of ["--color-text", "--color-text-2", "--color-muted", "--color-accent", "--color-pos", "--color-neg", "--color-warn", "--color-accent-2"]) {
            if (surface === "--color-accent-soft" && !["--color-text", "--color-accent"].includes(token)) continue;
            assert.ok(contrast(get(token), get(surface)) >= 4.5, `${token} ${get(token)} on ${surface} ${get(surface)}: ${contrast(get(token), get(surface)).toFixed(2)}`);
        }
    }
    for (const [fill] of [["--color-accent-fill"], ["--color-pos-fill"], ["--color-neg-fill"], ["--color-accent-2-fill"]]) {
        assert.ok(contrast("#FFFFFF", get(fill)) >= 4.5, `white on ${fill} ${get(fill)}`);
    }
});

test("the focus ring and the edge of a control are visible (3:1) on the page and the card", () => {
    for (const surface of ["--color-bg", "--color-surface"]) {
        assert.ok(contrast(get("--color-focus"), get(surface)) >= 3, "focus on " + surface);
        assert.ok(contrast(get("--color-control-border"), get(surface)) >= 3, "control edge on " + surface);
    }
});

test("Crystal Glass only sets tokens and visual properties: no display, position, size or grid rule", () => {
    const rules = crystal.replace(/:root\[data-skin="crystal"\] body::after \{[^}]*\}/, "")   // the page's decorative wave layer is the one fixed layer
        .replace(/@media[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, "")   // the one-line queries that hide the wave layer
        .replace(/@supports[\s\S]*?\n\}\n/g, "").replace(/@media[\s\S]*?\n\}\n/g, "");
    assert.doesNotMatch(rules, /\b(display|grid-template|flex-direction|position|width|height|margin|padding|order)\s*:/, "no layout property");
});

test("the glass is made solid where backdrop blur is missing", () => {
    assert.match(crystal, /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
});

test("the ambient background: many soft lights over an opaque white-to-mist base, lavender barely there, waves on a click-through layer", () => {
    const field = vars["--field-light"];
    assert.ok((field.match(/radial-gradient\(/g) || []).length >= 5, "five or more soft lights");
    assert.match(field, /linear-gradient\(135deg, var\(--crystal-crystal\) 0%, var\(--crystal-mist\) 52%, var\(--crystal-white\) 100%\)\s*$/, "an opaque base underneath");
    const lavender = [...field.matchAll(/rgba\((2[0-4]\d), (2[0-4]\d), 255, ([0-9.]+)\)/g)].filter(m => Number(m[2]) < Number(m[1])).map(m => Number(m[3]));   // lavender: green below red (icy blue is the other way round)
    assert.ok(lavender.length >= 2 && Math.max(...lavender) <= 0.2, "lavender stays at 0.2 opacity or less: " + lavender.join(", "));
    assert.ok((vars["--crystal-waves"].match(/radial-gradient\(/g) || []).length >= 3, "curved glass sheets");
    assert.match(crystal, /body::after \{[^}]*pointer-events: none[^}]*\}/, "the waves cannot be clicked");
    assert.match(crystal, /body::after \{[^}]*position: fixed[^}]*z-index: -1/, "fixed, behind every card");
    const layer = crystal.match(/body::after \{[^}]*\}/)[0];
    assert.doesNotMatch(layer, /animation|filter|will-change|blur/, "static: no animation, filter or blur on the page layer");
    assert.match(crystal, /@media \(max-width: 767px\)[^}]*--crystal-waves/, "simpler on a small screen");
    for (const query of ["prefers-contrast: more", "forced-colors: active", "print"]) assert.match(crystal, new RegExp(`@media \\(?${query.replace(/[()]/g, "")}\\)?[^}]*body::after[^}]*display: none`), query);
});

test("the screen lock stays a fully opaque cover in Crystal Glass and shows the ambient background in full", () => {
    const lock = crystal.match(/:root\[data-skin="crystal"\] \.modal-overlay\.lock-screen \{([^}]*)\}/);
    assert.ok(lock, "a rule for the lock");
    assert.match(lock[1], /background: var\(--crystal-waves\), var\(--field-light\), var\(--color-bg\);/, "waves over lights over the solid page colour");
    assert.ok(crystal.indexOf(".modal-overlay.lock-screen") > crystal.indexOf('.modal-overlay {'), "it comes after the dimmed overlay rule");
    assert.equal(/^#[0-9a-f]{6}$/i.test(get("--color-bg")), true, "the last layer is a solid colour");
    assert.match(get("--field-light"), /var\(--crystal-white\) 100%\)\s*$/, "and the lights themselves end on an opaque base");
    const lockHtml = fs.readFileSync(path.join(STATIC, "panels", "password.html"), "utf8");
    assert.match(lockHtml, /class="modal-overlay lock-screen/, "the lock is a modal-overlay, which is why the rule is needed");
});

test("the cards let the ambient background through: translucent panels and chart cards with a soft blur, a translucent Calendar stage, and tables stay clear", () => {
    assert.match(crystal, /\.panel, :root\[data-skin="crystal"\] \.chart-card \{[^}]*background: color-mix\(in srgb, var\(--color-surface\) (\d+)%, transparent\)/, "translucent cards");
    const share = Number(crystal.match(/\.chart-card \{[^}]*color-mix\(in srgb, var\(--color-surface\) (\d+)%/)[1]);
    assert.ok(share >= 45 && share <= 70, "translucent but still carrying text: " + share + "%");
    assert.match(crystal, /\.chart-card \{[^}]*backdrop-filter: blur\(var\(--glass-blur-soft\)\)/, "the softer blur token");
    for (const token of ["--color-surface-stage", "--color-surface-cell"]) assert.match(vars[token], /^rgba\(255, 255, 255, 0\.[4-7]\d*\)/, token + " is translucent");
    assert.match(crystal, /table \{ background: var\(--glass-clear\); \}/, "tables stay the clear glass");
    assert.match(crystal, /@supports not[\s\S]*\.chart-card \{ background: var\(--color-surface\); \}/, "solid again where there is no blur");
});

test("the progress bars take the theme's colours: blue, ok, warning and over each have a light-edged pair, and a glow of the same hue", () => {
    for (const kind of ["blue", "ok", "mid", "high"]) for (const end of ["from", "to"]) assert.match(vars[`--bar-${kind}-${end}`] || "", /^#[0-9A-F]{6}$/i, `--bar-${kind}-${end}`);
    assert.notEqual(vars["--bar-ok-from"], own.light["--bar-ok-from"], "not the old Light green");
    assert.match(crystal, /\.usage-fill\.low \{ --bar-glow: rgba\(63, 181, 146/, "ok glow is the mint");
    assert.match(crystal, /\.usage-fill\.mid \{ --bar-glow: rgba\(214, 155, 66/, "warning glow is the amber");
    assert.match(crystal, /\.usage-fill\.high \{ --bar-glow: rgba\(215, 101, 101/, "over glow is the coral");
});

test("the account level cards are pale glass in the theme's hues with dark text (7:1 or more), the deep colours stay for white-text buttons, and the tilt reaches 18 degrees", () => {
    for (let i = 0; i <= 6; i++) {
        assert.ok(contrast("#FFFFFF", vars[`--level-${i}`]) >= 4.5, `white on --level-${i} ${vars[`--level-${i}`]} (the Add button)`);
        assert.ok(contrast(vars["--color-text"], vars[`--lt-tint-${i}`]) >= 7, `text on --lt-tint-${i} ${vars[`--lt-tint-${i}`]}`);
        assert.ok(contrast(vars["--color-text-2"], vars[`--lt-tint-${i}`]) >= 4.5, `secondary text on --lt-tint-${i}`);
    }
    assert.match(crystal, /\.level-tile \{ color: var\(--color-text\);[^}]*background: linear-gradient\(145deg, color-mix\(in srgb, var\(--lv-tint\) 62%, white\), var\(--lv-tint\)\)/, "a pale tile, not the deep colour");
    for (const level of ["level-1", "level-2", "level-3", "level-4", "level-5", "level-6"]) assert.match(crystal, new RegExp(`\\.${level} \\{ --lv-tint`), level);
    const tilt = fs.readFileSync(path.join(STATIC, "js/core/tilt.js"), "utf8");
    assert.match(tilt, /attachTilt\(host, target, card, max = 18\)/, "the tilt");
    assert.match(tilt, /host\.getBoundingClientRect\(\)/, "the pointer is read on the cell that stays still, not on the leaning card");
    const accounts = fs.readFileSync(path.join(STATIC, "js/panels/accounts.js"), "utf8");
    assert.match(accounts, /attachTilt\(wrap, lean, tile\)/);
    assert.match(accounts, /wrap\.addEventListener\("click", e => \{ if \(e\.target === wrap \|\| e\.target === lean\) tile\.click\(\);/, "a click on the margin round a leaning card reaches it");
});

test("the three theme buttons are named Snow, Night and Fire (the ids and data-theme values stay light, dark and color)", () => {
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    for (const [id, name] of [["light", "Snow"], ["dark", "Night"], ["color", "Fire"]]) {
        assert.match(html, new RegExp(`id="theme-${id}"[^>]*title="${name}"[\\s\\S]*?side-label">${name}<`), `${id} is ${name}`);
    }
});

test("the (i) notes are readable on Snow: their bubble is pale there, so their text must be the dark text colour, not the light one the base style gives them", () => {
    const crystal = fs.readFileSync(path.join(STATIC, "css/crystal-theme.css"), "utf8");
    assert.match(crystal, /:root\[data-skin="crystal"\] \.info-tooltip \{ color: var\(--color-text\); \}/);
    assert.match(crystal, /\.info-tooltip \{\s*background: var\(--chart-tooltip-bg\)/, "the bubble is the pale glass (so white text on it is invisible)");
});
