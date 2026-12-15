const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

/* Phase 2 guarantees about the files themselves: no native dialogs, every popup described, every form control named, the new style sheet in place. */
const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");
const list = dir => fs.readdirSync(path.join(STATIC, dir), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? list(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const panels = fs.readdirSync(path.join(STATIC, "panels")).filter(f => f.endsWith(".html"));
const html = f => read(path.join("panels", f));
const stripComments = js => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

test("the browser's own alert, confirm and prompt are gone: questions are dialogs and messages are toasts", () => {
    const found = [];
    for (const file of list("js").filter(f => f.endsWith(".js"))) {
        const code = stripComments(read(file)).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""');   // not the text of a message
        for (const m of code.matchAll(/(?<![\w$.])(alert|confirm|prompt)\s*\(/g)) found.push(`${file}: ${m[1]}(`);
    }
    assert.deepEqual(found, []);
});

test("every popup is a dialog the script can describe: an overlay with a .modal, a heading and (but for the screen lock) a close button", () => {
    const all = [...read("Dashboard.html").split("\n"), ...panels.flatMap(f => html(f).split("\n"))].join("\n");
    const overlays = [...all.matchAll(/<div class="modal-overlay[^"]*" id="([^"]+)">/g)].map(m => m[1]);
    assert.equal(overlays.length, 16, "the fifteen popups and the confirm dialog: " + overlays.join(", "));
    for (const id of overlays) {
        const start = all.indexOf(`id="${id}"`);
        const next = all.indexOf('class="modal-overlay', start + 10);
        const block = all.slice(start, next < 0 ? undefined : next);
        assert.match(block, /class="modal[ "]/, `${id} has a .modal`);
        assert.match(block, /<h2[ >]/, `${id} has a heading to name it`);
        if (id !== "lockOverlay") assert.match(block, /class="modal-close/, `${id} has a close button (Escape presses it)`);
    }
});

test("every close button has a name for a screen reader", () => {
    for (const file of panels) {
        for (const m of html(file).matchAll(/<button[^>]*class="modal-close[^>]*>/g)) assert.match(m[0], /aria-label="[^"]+"/, `${file}: ${m[0]}`);
    }
});

test("every form control in the page's fragments has a label, an aria-label or sits inside a label", () => {
    const missing = [];
    for (const file of panels) {
        const text = html(file);
        const labelled = new Set([...text.matchAll(/<label[^>]*\bfor="([^"]+)"/g)].map(m => m[1]));
        for (const m of text.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
            const attrs = m[2];
            if (/type="hidden"/.test(attrs)) continue;
            const id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
            const before = text.slice(0, m.index);
            const insideLabel = before.lastIndexOf("<label") > before.lastIndexOf("</label>");
            if (!(id && labelled.has(id)) && !/aria-label(ledby)?=/.test(attrs) && !insideLabel) missing.push(`${file}: ${m[0].slice(0, 80)}`);
        }
    }
    assert.deepEqual(missing, []);
});

test("a label's for points at a control that exists in the same fragment", () => {
    for (const file of panels) {
        const text = html(file);
        for (const m of text.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) assert.ok(text.includes(`id="${m[1]}"`), `${file}: label for ${m[1]}`);
    }
});

test("components.css is loaded right after base.css (so every later style sheet still wins over it), and the confirm dialog is on the page", () => {
    const shell = read("Dashboard.html");
    const links = [...shell.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
    assert.equal(links.indexOf("css/components.css"), links.indexOf("css/base.css") + 1);
    assert.match(shell, /data-include="panels\/confirm-dialog\.html"/);
});

test("the dialogs' body scrolls and their footer stays put, and there is no phone layout in the shared components", () => {
    const css = read("css/components.css").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(css, /\.modal:has\(> \.modal-body\)\s*\{[^}]*max-height:\s*calc\(100vh - 2 \* var\(--space-24\)\)[^}]*overflow:\s*hidden/);
    assert.match(css, /\.modal:has\(> \.modal-body\) > \.modal-body\s*\{[^}]*overflow-y:\s*auto/);
    assert.doesNotMatch(css, /max-width:\s*\d+px\)/, "no phone media query: desktop and tablet only (coarse pointers are the touch tablets)");
    assert.match(css, /@media \(pointer: coarse\)/);
});

test("toast and the confirm dialog sit above the dialogs and below the screen lock", () => {
    const css = read("css/components.css");
    assert.match(css, /\.toast-region\s*\{[^}]*z-index:\s*150/);
    assert.match(css, /#confirmOverlay\s*\{\s*z-index:\s*120/);
    assert.match(read("css/modal.css"), /z-index:\s*100/);
    assert.match(read("css/lock.css"), /z-index:\s*200/);
});
