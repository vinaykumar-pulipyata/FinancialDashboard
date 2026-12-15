// Phase G: the dialog and control refinements reach Dark and Light only.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { stripColorTwins } = require("./css-dark-light");

const css = stripColorTwins(fs.readFileSync(path.join(STATIC, "css", "forms.css"), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");

test("every rule in forms.css is scoped to Dark and Light, and the sheet is linked after the sheets it overrides", () => {
    assert.doesNotMatch(css, /data-theme="color"/);
    const selectors = [...css.matchAll(/(?:^|[}\n])\s*([^{}@]+?)\s*\{/g)].map(m => m[1].trim());
    assert.ok(selectors.length >= 8, "rules were read");
    for (const sel of selectors) assert.match(sel, /^:root:is\(\[data-theme="dark"\], \[data-theme="light"\]\) /, sel);
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    for (const earlier of ["modal.css", "transaction-form.css", "components.css"]) assert.ok(html.indexOf(`css/${earlier}`) < html.indexOf("css/forms.css"), earlier);
});

test("the transaction dialog is neutral: no header or body painted in the colour of its kind", () => {
    assert.match(css, /\.modal\[class\*="txn-"\] \.modal-header \{ background: transparent;/);
    assert.match(css, /\.modal\[class\*="txn-"\] \.modal-body \{ background: transparent; \}/);
    assert.match(css, /\.modal\[class\*="txn-"\] \.btn-primary \{ background: var\(--color-accent-fill\); \}/);
});
