const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Popovers: open on click, Enter, Space or focus-and-keyboard, never only on hover; Escape and a click elsewhere close them. */
function page() {
    const p = createPage();
    p.run(`var documentClicks = []; document.addEventListener = (type, fn) => { if (type === "click") documentClicks.push(fn); };`);
    p.load("core/util.js", "core/popover.js");
    return p;
}
const ev = (key, extra) => `{ key: ${JSON.stringify(key)}, preventDefault() {}, stopPropagation() { stopped++; } }`;

test("the trigger becomes a button that says whether it is open and points at its note", () => {
    const p = page();
    p.run(`var tag = infoTag("What this means")`);
    assert.equal(p.run(`tag.getAttribute("role")`), "button");
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "false");
    assert.equal(p.run(`tag.getAttribute("tabindex")`), "0");
    assert.equal(p.run(`tag.getAttribute("aria-label")`), "More information");
    const noteId = p.run(`tag.getAttribute("aria-describedby")`);
    assert.equal(p.run(`tag.children[1].id`), noteId);
    assert.equal(p.run(`tag.children[1].getAttribute("role")`), "tooltip");
    assert.equal(p.run(`tag.children[1].textContent`), "What this means");
});

test("a click, Enter and Space open it, and the same again closes it", () => {
    const p = page();
    p.run(`var stopped = 0; var tag = infoTag("Note")`);
    p.run(`tag.fire("click")`);
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "true");
    p.run(`tag.fire("click")`);
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "false");
    p.run(`tag.fire("keydown", ${ev("Enter")})`);
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "true");
    p.run(`tag.fire("keydown", ${ev(" ")})`);
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "false");
});

test("Escape closes it without leaving the page's dialog open behind it being closed too", () => {
    const p = page();
    p.run(`var stopped = 0; var tag = infoTag("Note"); tag.fire("click"); tag.fire("keydown", ${ev("Escape")})`);
    assert.equal(p.run(`tag.getAttribute("aria-expanded")`), "false");
    assert.equal(p.run("stopped"), 1, "the key stops here, so a dialog around it stays open");
});

test("a click anywhere else closes it, and opening another closes the first", () => {
    const p = page();
    p.run(`var a = infoTag("A"), b = infoTag("B"); a.fire("click")`);
    p.run(`documentClicks.forEach(fn => fn({}))`);
    assert.equal(p.run(`a.getAttribute("aria-expanded")`), "false");
    p.run(`a.fire("click"); b.fire("click")`);
    assert.deepEqual(p.run(`[a.getAttribute("aria-expanded"), b.getAttribute("aria-expanded")]`), ["false", "true"]);
});

test("the note is text, never markup", () => {
    const p = page();
    p.run(`var tag = infoTag("<b>bold</b>")`);
    assert.equal(p.run(`tag.children[1].textContent`), "<b>bold</b>");
    assert.equal(p.run(`tag.children[1].children.length`), 0);
});
