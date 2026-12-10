// Phase C1: the Coming up strip. Its markup comes right before the panels and controls them, and its style sheet reaches Dark and Light only.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { stripColorTwins } = require("./css-dark-light");

const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");

test("the strip is a button right before the panels, closed, and names what it controls", () => {
    const html = read("Dashboard.html");
    assert.match(html, /<button type="button" class="dock-strip hidden" id="dockStrip" aria-expanded="false" aria-controls="remindersBar"><\/button>/);
    assert.ok(html.indexOf('id="dockStrip"') < html.indexOf('id="remindersBar"'), "the strip is above the panels");
    assert.match(html, /href="css\/dock\.css"/);
});

test("the strip is display: none by default and every rule under the breakpoint is Dark/Light-scoped (Color gets the same rules as twins: color-parity.test.js)", () => {
    const css = stripColorTwins(read("css/dock.css")).replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(css, /^\s*\.dock-strip \{ display: none; \}/);
    assert.doesNotMatch(css, /data-theme="color"/);
    const selectors = [...css.matchAll(/(?:^|[}\n])\s*([^{}@]+?)\s*\{/g)].map(m => m[1].trim()).filter(s => s !== ".dock-strip");
    assert.ok(selectors.length >= 8);
    for (const sel of selectors) assert.match(sel, /^:root:is\(\[data-theme="dark"\], \[data-theme="light"\]\) /, sel);
    assert.match(css, /max-width: 1439px/, "under 1440 px, so 768, 1024 and 1280 laptops get the strip");
    assert.doesNotMatch(css, /1279px/);
});
