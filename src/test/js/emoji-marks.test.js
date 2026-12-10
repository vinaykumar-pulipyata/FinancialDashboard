// Phase A3: an emoji in the page is drawn through emojiMark / markedLabel (Color keeps the emoji, Dark and Light draw the sprite icon).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

const util = fs.readFileSync(path.join(STATIC, "js", "core", "util.js"), "utf8");
const sprite = fs.readFileSync(path.join(STATIC, "panels", "icons.html"), "utf8");

test("every emoji that emojiMark knows draws an icon that is in the sprite", () => {
    const table = util.match(/const MARK_ICONS = Object\.freeze\(\{([\s\S]*?)\}\);/)[1];
    const names = [...table.matchAll(/"[^"]+": "([a-z-]+)"/g)].map(m => m[1]);
    assert.ok(names.length >= 20, "the table was read");
    for (const name of names) assert.ok(sprite.includes(`id="i-${name}"`), `${name} is a symbol in panels/icons.html`);
});

test("no icon-only button puts a bare emoji in its text: it uses emojiMark", () => {
    const dir = path.join(STATIC, "js", "panels");
    const bare = [];
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
        fs.readFileSync(path.join(dir, file), "utf8").split("\n").forEach((line, i) => {
            if (/textContent: "(✏️|🗑️?|👁️|🙈)"|\.textContent = "(✏️|🗑️?|🧾|👁️|🙈)"/u.test(line)) bare.push(`${file}:${i + 1}`);
        });
    }
    assert.deepEqual(bare, []);
});
