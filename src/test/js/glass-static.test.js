// Glass, step 1: the view card is frosted glass (one blur radius, the shared token) and the tab strip glass by layers, in Dark and Light only.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { stripColorTwins } = require("./css-dark-light");

const css = stripColorTwins(fs.readFileSync(path.join(STATIC, "css", "glass.css"), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");

test("glass.css reaches Dark and Light only, blurs only the view card with the shared radius, and sits inside the media query that falls back to the solid card", () => {
    assert.doesNotMatch(css, /data-theme="color"/);
    const blurs = [...css.matchAll(/(?<!-webkit-)backdrop-filter:\s*([^;]*);/g)].map(m => m[1].trim());
    assert.equal(blurs.length, 2, "one for Dark and one for Light, both on the view card");
    for (const b of blurs) assert.match(b, /^blur\(var\(--glass-blur\)\) saturate\(1\.6\)$/, "the one blur token, never a radius of its own");
    assert.doesNotMatch(css.match(/\.ws-tabs \{[^}]*\}/g).join(""), /backdrop-filter/, "the tab strip is not blurred");
    assert.match(css, /^\s*@media \(prefers-contrast: no-preference\) and \(not \(forced-colors: active\)\) and \(not \(prefers-reduced-transparency: reduce\)\) \{/);
    const selectors = [...css.matchAll(/(?:^|[}\n])\s*([^{}@]+?)\s*\{/g)].map(m => m[1].trim());
    assert.ok(selectors.length >= 8);
    for (const sel of selectors) for (const part of sel.split(",")) assert.match(part.trim(), /^:root\[data-theme="(dark|light)"\] /, part.trim());
});

test("the sheet is linked after the sheets it builds on", () => {
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    for (const earlier of ["workspace.css", "calendar.css", "components.css"]) assert.ok(html.indexOf(`css/${earlier}`) < html.indexOf("css/glass.css"), earlier);
});
