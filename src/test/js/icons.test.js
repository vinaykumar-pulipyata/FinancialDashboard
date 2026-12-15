const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");

/* The icon sprite (panels/icons.html) and the helper that draws from it (js/core/icons.js). */
const sprite = fs.readFileSync(path.join(STATIC, "panels", "icons.html"), "utf8");
const symbols = [...sprite.matchAll(/<symbol id="i-([a-z-]+)" viewBox="0 0 24 24">(.*?)<\/symbol>/g)];

function page() {
    const p = createPage();
    p.run(`var sent = [];
        function api(path, options) { sent.push(options.body); return Promise.resolve(null); }`);
    return p.load("core/client-log.js", "core/icons.js");
}

test("the names in icons.js and the symbols in the sprite are the same list", () => {
    const names = page().run("[...ICON_NAMES]");
    assert.deepEqual([...names].sort(), symbols.map(m => m[1]).sort());
    assert.equal(new Set(names).size, names.length, "no name twice");
});

test("the sprite holds only drawing shapes: no script, event handler, link, style or text", () => {
    const body = sprite.replace(/<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(body, /<script|<style|<foreignObject|<image|<text|<a[ >]|<use|\son[a-z]+=|href=|style=|javascript:/i);
    for (const [, name, shapes] of symbols) {
        const tags = [...shapes.matchAll(/<([a-z]+)/g)].map(m => m[1]);
        assert.ok(tags.length > 0, `${name} has a shape`);
        for (const tag of tags) assert.ok(["path", "rect", "circle", "line", "polyline", "polygon", "ellipse"].includes(tag), `${name} uses <${tag}>`);
    }
    assert.match(sprite, /<svg class="icon-sprite"[^>]*aria-hidden="true"/, "the sprite is hidden from assistive technology");
});

test("an icon is an svg that points at its symbol and is hidden from screen readers", () => {
    const p = page();
    p.run(`var svg = svgIcon("wallet")`);
    assert.equal(p.run("svg.getAttribute('class')"), "icon");
    assert.equal(p.run("svg.getAttribute('width')"), "20");
    assert.equal(p.run("svg.getAttribute('height')"), "20");
    assert.equal(p.run("svg.getAttribute('viewBox')"), "0 0 24 24");
    assert.equal(p.run("svg.getAttribute('aria-hidden')"), "true");
    assert.equal(p.run("svg.getAttribute('role')"), undefined);
    assert.equal(p.run("svg.children[0].getAttribute('href')"), "#i-wallet");
});

test("an icon with a label is an image for screen readers, and size and extra classes are applied", () => {
    const p = page();
    p.run(`var svg = svgIcon("alert", { size: 24, label: "Late", className: "late" })`);
    assert.equal(p.run("svg.getAttribute('role')"), "img");
    assert.equal(p.run("svg.getAttribute('aria-label')"), "Late");
    assert.equal(p.run("svg.getAttribute('aria-hidden')"), undefined);
    assert.equal(p.run("svg.getAttribute('class')"), "icon late");
    assert.equal(p.run("svg.getAttribute('width')"), "24");
});

test("a size that is not 16, 20 or 24 becomes 20", () => {
    const p = page();
    for (const bad of ["13", "'<b>'", "NaN", "undefined"]) assert.equal(p.run(`svgIcon("x", { size: ${bad} }).getAttribute("width")`), "20");
});

test("a name that is not in the list cannot reach the link: a neutral icon is drawn and one code is logged, never the name", () => {
    const p = page();
    const hostile = `"><script>alert(1)</script>`;
    p.run(`var a = svgIcon(${JSON.stringify(hostile)}); var b = svgIcon("../../etc/passwd"); var c = svgIcon(undefined)`);
    for (const v of ["a", "b", "c"]) assert.equal(p.run(`${v}.children[0].getAttribute("href")`), "#i-circle-dashed");
    const sent = p.run("sent");
    assert.deepEqual(sent, [{ level: "WARN", event: "icons.unknown-name", detail: "" }], "logged once");
    assert.ok(!JSON.stringify(sent).includes("script") && !JSON.stringify(sent).includes("passwd"));
});

test("a label is set as an attribute, so text from the database cannot become markup", () => {
    const p = page();
    p.run(`var svg = svgIcon("tag", { label: "<img src=x onerror=alert(1)>" })`);
    assert.equal(p.run("svg.getAttribute('aria-label')"), "<img src=x onerror=alert(1)>");
    assert.equal(p.run("svg.children.length"), 1, "still only the <use>");
});

test("start-up says so in the log when the sprite did not load, and says nothing when it did", () => {
    const missing = page();
    missing.run(`document.getElementById = () => null; initIcons()`);
    assert.deepEqual(missing.run("sent"), [{ level: "ERROR", event: "icons.sprite-missing", detail: "panels/icons.html" }]);
    const fine = page();
    fine.run("initIcons()");
    assert.deepEqual(fine.run("sent"), []);
});

test("the icon helper never builds markup from a string", () => {
    const code = fs.readFileSync(path.join(STATIC, "js", "core", "icons.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|document\.write|eval\(/);
});
