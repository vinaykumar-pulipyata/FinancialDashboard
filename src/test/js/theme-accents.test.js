/* The progress bars and level cards of Dark and Color (css/theme-accents.css). */
const test = require("node:test");
const assert = require("node:assert/strict");
const { css, block, variables, dark, colour, contrast } = require("./theme-vars");

const sheet = css("theme-accents.css");
const darkVars = variables(block(sheet, ':root[data-theme="dark"]'));
const colorVars = variables(block(sheet, ':root[data-theme="color"]'));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (a, pa, b) => toHex(hex(a).map((v, i) => v * pa + hex(b)[i] * (1 - pa)));   // pa of a over b

test("both themes set all four bar colour pairs, in their own palette and not the old ones", () => {
    for (const vars of [darkVars, colorVars]) for (const kind of ["blue", "ok", "mid", "high"]) for (const end of ["from", "to"]) assert.match(vars[`--bar-${kind}-${end}`] || "", /^#[0-9A-F]{6}$/i);
    assert.equal(darkVars["--bar-blue-to"], "#4DD8EE", "Dark's neutral bar is its cyan accent");
    assert.equal(colorVars["--bar-blue-from"], "#C2410C", "Color's neutral bar is its flame orange");
    assert.match(sheet, /data-theme="dark"\] \.usage-fill\.high \{ --bar-glow: rgba\(255, 143, 134/);
    assert.match(sheet, /data-theme="color"\] \.usage-fill\.high \{ --bar-glow: rgba\(184, 52, 43/);
});

test("Dark level cards: the text stays readable (7:1; the small lines 4.5:1) on every card's lightest and darkest stop", () => {
    for (let i = 0; i <= 6; i++) {
        const hue = darkVars[`--lt-hue-${i}`];
        for (const stop of [mix(hue, 0.18, dark["--color-surface-raised"]), mix(hue, 0.09, dark["--color-surface"])]) {
            assert.ok(contrast(dark["--color-text"], stop) >= 7, `text on level ${i} ${stop}`);
            assert.ok(contrast(mix(dark["--color-text"], 0.82, stop), stop) >= 4.5, `the count and sub line (82% text) on level ${i} ${stop}`);
        }
        assert.ok(contrast(hue, mix(hue, 0.18, dark["--color-surface-raised"])) >= 4.5, `the level's number in its hue on its card (${i})`);
    }
});

test("Color level cards: pale warm tints with the theme's dark text (7:1), a tint for each of the seven levels", () => {
    for (let i = 0; i <= 6; i++) {
        assert.ok(contrast(colour["--color-text"], colorVars[`--lt-tint-${i}`]) >= 7, `text on tint ${i}`);
        assert.ok(contrast(colour["--color-text-2"], colorVars[`--lt-tint-${i}`]) >= 4.5, `secondary text on tint ${i}`);
    }
    for (const level of ["level-1", "level-2", "level-3", "level-4", "level-5", "level-6"]) assert.match(sheet, new RegExp(`data-theme="color"\\] \\.${level} \\{ --lv-tint`));
    for (const level of ["level-1", "level-2", "level-3", "level-4", "level-5", "level-6"]) assert.match(sheet, new RegExp(`data-theme="dark"\\] \\.${level} \\{ --tile-hue`));
});

test("the sheet sets only colours: no layout property", () => {
    assert.doesNotMatch(sheet, /\b(display|position|width|height|margin|padding|flex|grid)[a-z-]*\s*:/);
});
