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

test("a transfer is blue in Fire too: its own blue tokens (the theme's accent is orange-red, which reads as an expense), readable, and used wherever a transfer is coloured", () => {
    const fs = require("node:fs"), path = require("node:path");
    const { STATIC } = require("./harness");
    assert.equal(colorVars["--color-transfer"], "#255A99");
    assert.equal(colorVars["--color-transfer-fill"], "#2F6DAA");
    assert.equal(darkVars["--color-transfer"], undefined, "Night and Snow keep their own accents (cyan and blue), which already read as blue");
    for (const surface of ["--color-surface", "--color-bg", "--color-surface-sunken"]) assert.ok(contrast(colorVars["--color-transfer"], colour[surface]) >= 4.5, "transfer text on " + surface + ": " + contrast(colorVars["--color-transfer"], colour[surface]).toFixed(2));
    assert.ok(contrast("#FFFFFF", colorVars["--color-transfer-fill"]) >= 4.5, "white on the fill");
    assert.ok(contrast(colorVars["--color-transfer"], colorVars["--color-transfer-fill"]) > 1, "and it is a blue, not the red of an expense");
    const [r, g, b] = [1, 3, 5].map(i => parseInt(colorVars["--color-transfer"].slice(i, i + 2), 16));
    assert.ok(b > r + 50 && b > g, "blue: " + [r, g, b]);
    const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");
    assert.match(read("css/modal.css"), /data-kind=TRANSFER\] \{ --kind: var\(--color-transfer, var\(--accent\)\); --kind-fill: var\(--color-transfer-fill, var\(--accent-fill\)\); \}/, "the Transfer chip");
    assert.match(read("css/transactions.css"), /\.amt\.transfer \{ color: var\(--color-transfer, var\(--accent\)\); \}/, "its amount in the list");
    assert.match(read("css/transactions.css"), /\.kind-badge\.transfer \{ background: var\(--color-transfer-fill, var\(--accent-fill\)\); \}/, "its badge");
    assert.match(read("css/transaction-form.css"), /\.modal\.txn-transfer \{ --op: var\(--color-transfer-fill, var\(--accent-fill\)\);/, "the Transfer form");
});
