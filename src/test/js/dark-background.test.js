/* The Dark theme's ambient background (css/dark-background.css): cool lights and thin glass sheets on the page's own black, behind every card. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { css, block, variables, dark } = require("./theme-vars");

const sheet = css("dark-background.css");
const vars = variables(block(sheet, ':root[data-theme="dark"]'));

test("the sheet is loaded after the Crystal Glass one", () => {
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    assert.ok(html.indexOf("css/crystal-theme.css") < html.indexOf("css/dark-background.css"));
});

test("the lights are cool and soft: five or more, none stronger than 0.35, and no opaque base that would lift the black", () => {
    const field = vars["--dark-field"];
    assert.ok((field.match(/radial-gradient\(/g) || []).length >= 5);
    assert.doesNotMatch(field, /linear-gradient/, "only translucent lights: the page's black shows between them");
    const alphas = [...field.matchAll(/rgba\(\d+, \d+, \d+, ([0-9.]+)\)/g)].map(m => Number(m[1]));
    assert.ok(Math.max(...alphas) <= 0.35, "strongest light " + Math.max(...alphas));
});

test("the glass sheets are curved edges of large ellipses plus soft streaks, all faint", () => {
    const waves = vars["--dark-waves"];
    assert.ok((waves.match(/radial-gradient\(/g) || []).length >= 3);
    assert.ok((waves.match(/linear-gradient\(/g) || []).length >= 2);
    const alphas = [...waves.matchAll(/rgba\(\d+, \d+, \d+, ([0-9.]+)\)/g)].map(m => Number(m[1]));
    assert.ok(Math.max(...alphas) <= 0.22, "strongest edge " + Math.max(...alphas));
});

test("the layers are fixed, behind every card, click-through and static; the sheets hide for contrast, forced colours and print", () => {
    const layer = sheet.match(/body::after \{[^}]*\}/)[0];
    assert.match(layer, /position: fixed/);
    assert.match(layer, /z-index: -1/);
    assert.match(layer, /pointer-events: none/);
    assert.doesNotMatch(layer, /animation|filter|will-change|blur/);
    for (const query of ["prefers-contrast: more", "forced-colors: active", "print"]) assert.match(sheet, new RegExp(`@media \\(?${query}\\)?[^}]*body::after[^}]*display: none`), query);
    assert.match(sheet, /@media \(max-width: 767px\)[^}]*--dark-waves/, "simpler on a small screen");
});

test("the page black and the card colour the chart colours were checked on are not touched, and the lock stays an opaque cover", () => {
    assert.equal(dark["--color-bg"].toLowerCase(), "#05070a");
    assert.equal(dark["--color-surface"].toLowerCase(), "#171d26");
    assert.doesNotMatch(sheet, /--color-bg\s*:|--color-surface\s*:/, "no colour token is set here");
    assert.match(sheet, /\.modal-overlay\.lock-screen \{ background: var\(--dark-waves\), var\(--dark-field\), var\(--color-bg\); \}/);
});
