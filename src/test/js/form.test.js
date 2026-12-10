const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Accessible form fields: a real label for the control, hint and error tied to it, an alert for a problem. */
function page() {
    const p = createPage();
    p.load("core/util.js", "core/form.js");
    return p;
}

test("a field has a label that points at its control, and the control gets an id when it has none", () => {
    const p = page();
    p.run(`var input = el("input", { type: "number" }); var f = formField("Amount (₹)", input)`);
    const id = p.run("input.id");
    assert.match(id, /^field\d+$/);
    assert.equal(p.run(`f.children[0].tag`), "label");
    assert.equal(p.run(`f.children[0].htmlFor`), id);
    assert.equal(p.run(`f.children[0].textContent`), "Amount (₹)");
});

test("a control that already has an id keeps it", () => {
    const p = page();
    p.run(`var input = el("input", { id: "txnAmount" }); var f = formField("Amount", input)`);
    assert.equal(p.run("input.id"), "txnAmount");
    assert.equal(p.run(`f.children[0].htmlFor`), "txnAmount");
});

test("a hint is tied to the control; an error line appears only when there is a problem, is an alert, and is tied to the control too", () => {
    const p = page();
    p.run(`var input = el("input", { id: "a" }); var f = formField("Name", input, { hint: "As on the card" }); 0`);
    assert.equal(p.run(`input.getAttribute("aria-describedby")`), "aHint");
    assert.equal(p.run(`f.querySelector(".field-hint").textContent`), "As on the card");
    assert.equal(p.run(`f.querySelector(".field-error")`), null, "no empty alert on a field with no problem");
    p.run(`setFieldError(f, "Too long"); 0`);
    assert.equal(p.run(`input.getAttribute("aria-describedby")`), "aHint aError");
    assert.equal(p.run(`f.querySelector(".field-error").getAttribute("role")`), "alert");
});

test("a field made with an error already shows it", () => {
    const p = page();
    p.run(`var input = el("input", { id: "a" }); var f = formField("Name", input, { error: "Required" }); 0`);
    assert.equal(p.run(`f.querySelector(".field-error").textContent`), "Required");
    assert.equal(p.run(`input.getAttribute("aria-invalid")`), "true");
});

test("a problem is shown under the field and marks the control invalid; clearing it takes both away", () => {
    const p = page();
    p.run(`var input = el("input", { id: "a" }); var f = formField("Name", input); setFieldError(f, "Give it a name")`);
    assert.equal(p.run(`f.querySelector(".field-error").textContent`), "Give it a name");
    assert.equal(p.run(`input.getAttribute("aria-invalid")`), "true");
    p.run(`setFieldError(f, "")`);
    assert.equal(p.run(`input.hasAttribute("aria-invalid")`), false);
    assert.equal(p.run(`f.querySelector(".field-error").textContent`), "");
});

test("focusFirstInvalid moves focus to the first control marked invalid", () => {
    const p = page();
    p.run(`var a = el("input", { id: "a" }), b = el("input", { id: "b" }); var fa = formField("A", a), fb = formField("B", b);
        var root = el("div", {}, fa, fb); b.focus = () => { document.activeElement = b; }; a.focus = () => { document.activeElement = a; };
        setFieldError(fb, "Too long"); var got = focusFirstInvalid(root)`);
    assert.equal(p.run("got === b && document.activeElement === b"), true);
    assert.equal(p.run("focusFirstInvalid(el('div'))"), null);
});

test("several controls in one field share the label of the first, and text is never markup", () => {
    const p = page();
    p.run(`var a = el("input", { id: "x" }), b = el("select"); var f = formField("<i>Day</i>", [a, b])`);
    assert.equal(p.run(`f.children[0].htmlFor`), "x");
    assert.equal(p.run(`f.children[1].className`), "txn-inline");
    assert.equal(p.run(`f.children[0].textContent`), "<i>Day</i>");
});
