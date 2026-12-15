// The marks are drawn icons and nothing in the page is an emoji: icon names point at real symbols, and no source file or page carries an emoji
// (a text symbol such as the rupee sign, the cross or the triangles is not one).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const sprite = fs.readFileSync(path.join(STATIC, "panels", "icons.html"), "utf8");
const icons = fs.readFileSync(path.join(STATIC, "js", "core", "icons.js"), "utf8");

test("every icon name given to iconMark, markedLabel or written as a <use> exists in the sprite and in ICON_NAMES", () => {
    const names = new Set();
    for (const f of walk(path.join(STATIC, "js")).filter(f => f.endsWith(".js"))) {
        const text = fs.readFileSync(f, "utf8");
        for (const m of text.matchAll(/(?:iconMark|markedLabel)\(\s*"([a-z-]+)"/g)) names.add(m[1]);
        for (const m of text.matchAll(/\bicon: "([a-z-]+)"/g)) names.add(m[1]);
    }
    for (const f of [path.join(STATIC, "Dashboard.html"), ...walk(path.join(STATIC, "panels")).filter(f => f.endsWith(".html"))]) {
        for (const m of fs.readFileSync(f, "utf8").matchAll(/<use href="#i-([a-z-]+)"/g)) names.add(m[1]);
    }
    assert.ok(names.size >= 20, "the names were read: " + names.size);
    for (const name of names) {
        assert.ok(sprite.includes(`id="i-${name}"`), `${name} is a symbol in panels/icons.html`);
        assert.ok(icons.includes(`"${name}"`), `${name} is in ICON_NAMES`);
    }
});

test("no emoji is left in the scripts or the pages (written out or as a character reference)", () => {
    const EMOJI = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
    const allowed = new Set(["\u2715", "\u2713", "\u2714", "\u2630"]);   // the cross, the tick and the menu bars are plain text symbols
    const found = [];
    for (const f of [...walk(path.join(STATIC, "js")), ...walk(path.join(STATIC, "panels")), path.join(STATIC, "Dashboard.html")].filter(f => /\.(js|html)$/.test(f))) {
        const text = fs.readFileSync(f, "utf8");
        [...text].forEach(ch => { if (EMOJI.test(ch) && !allowed.has(ch)) found.push(path.relative(STATIC, f) + ": " + ch); });
        for (const m of text.matchAll(/&#(\d+);/g)) { const cp = Number(m[1]); if (EMOJI.test(String.fromCodePoint(cp)) && !allowed.has(String.fromCodePoint(cp))) found.push(path.relative(STATIC, f) + ": &#" + cp + ";"); }
    }
    assert.deepEqual(found, []);
});

test("an icon-only button never gets a bare emoji or character as its text: it uses iconMark", () => {
    const dir = path.join(STATIC, "js", "panels");
    const bare = [];
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
        fs.readFileSync(path.join(dir, file), "utf8").split("\n").forEach((line, i) => {
            if (/textContent: "(\u270F|\u{1F5D1}|\u{1F441}|\u{1F648})/u.test(line) || /\.textContent = "(\u270F|\u{1F5D1}|\u{1F9FE}|\u{1F441}|\u{1F648})/u.test(line)) bare.push(`${file}:${i + 1}`);
        });
    }
    assert.deepEqual(bare, []);
});
