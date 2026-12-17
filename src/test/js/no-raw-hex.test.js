// Phase A: a colour written as hex is only a token definition (--name: #abc123, in tokens.css, color-theme.css, base.css and charts.css).
// Everywhere else a style uses a variable (white text on a fill is var(--color-on-accent)); black and white in a mask or a mix are keywords.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

const DIR = path.join(STATIC, "css");
const HEX = /#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])/;
const DEFINES_TOKENS = new Set(["tokens.css", "color-theme.css", "crystal-theme.css", "theme-accents.css", "base.css", "charts.css"]);

test("a hex colour appears only as the value of a custom property, and only in the files that define tokens", () => {
    const found = [];
    for (const file of fs.readdirSync(DIR).filter(f => f.endsWith(".css"))) {
        const text = fs.readFileSync(path.join(DIR, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        text.split("\n").forEach((line, i) => {
            if (!HEX.test(line)) return;
            const declaredOnly = !HEX.test(line.replace(/--[a-z0-9-]+\s*:[^;{}]*/gi, ""));
            if (!declaredOnly || !DEFINES_TOKENS.has(file)) found.push(`${file}:${i + 1}`);
        });
    }
    assert.deepEqual(found, [], "raw hex outside a token definition: " + found.join(", "));
});
