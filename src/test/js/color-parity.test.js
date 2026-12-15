// Color parity: the Color theme is a light theme with its own tokens (color-theme.css), and it takes every refinement Dark and Light have (the glass, the tiers, the
// Calendar band and dock, the rail, headings, the Coming up strip, forms, transactions, the icons instead of emoji). Done by giving every rule that has a
// :root[data-theme="light"] selector a :root[data-theme="color"] twin in the same list (made once by a script that is no longer kept; the twins live in the style sheets now). These tests keep it that way.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

const DIR = path.join(STATIC, "css");
const SKIP = new Set(["tokens.css", "color-theme.css", "fonts.css"]);
const sheets = fs.readdirSync(DIR).filter(f => f.endsWith(".css") && !SKIP.has(f)).map(f => [f, fs.readFileSync(path.join(DIR, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")]);

function splitTop(text) {
    const parts = []; let depth = 0, cur = "";
    for (const ch of text) {
        if ("([".includes(ch)) depth++; else if (")]".includes(ch)) depth--;
        if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
    }
    return [...parts, cur];
}
/* every selector list in a sheet (the text before each "{" that is not an at-rule) */
const selectorLists = text => [...text.matchAll(/(?:^|[}{;])\s*([^{}@;]+?)\s*\{/g)].map(m => m[1]);

test("every selector that names Light has a Color twin in the same list (except the red + of the Calendar, which Color keeps)", () => {
    const missing = [];
    for (const [file, text] of sheets) {
        for (const list of selectorLists(text)) {
            const parts = splitTop(list).map(p => p.trim());
            for (const p of parts) {
                if (!p.startsWith(':root[data-theme="light"]') || p.includes(".cal-add")) continue;
                const twin = p.replace('[data-theme="light"]', '[data-theme="color"]');
                if (!parts.includes(twin) && !selectorLists(text).some(l => splitTop(l).map(x => x.trim()).includes(twin))) missing.push(`${file}: ${p}`);
            }
        }
    }
    assert.deepEqual(missing, [], "Light rules without a Color twin");
});

test("every :root:is([data-theme=\"dark\"], [data-theme=\"light\"]) list names Color too, and no surface tier is guarded against Color any more", () => {
    for (const [file, text] of sheets) {
        assert.doesNotMatch(text, /:is\(\[data-theme="dark"\], \[data-theme="light"\]\)/, `${file}: an :is() list without Color`);
        assert.doesNotMatch(text, /:root:not\(\[data-theme="color"\]\)/, `${file}: a guard that keeps Color out`);
    }
});

test("Color has the ambient field, the glass card and the rail's blur like Light, and keeps its own red add button", () => {
    const all = sheets.map(([, t]) => t).join("\n");
    assert.match(all, /:root\[data-theme="color"\] body::before \{ background: var\(--field-color\); \}/, "Color has the field, in its own mint and aqua");
    assert.match(all, /:root\[data-theme="color"\] \.ws-card/);
    assert.match(all, /:root\[data-theme="color"\] \.side-menu/);
    assert.match(all, /:where\(:root\[data-theme="color"\]\) \.cal-add \{ background: var\(--red-fill\)/);
    assert.doesNotMatch(all, /:root\[data-theme="color"\] \.cal-add/, "the + keeps its own Color rule only");
});
