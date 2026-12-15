const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Segmented controls: one chosen, roving Tab stop, arrow keys, and the page's own click handlers still do the work. */
function page() {
    const p = createPage();
    p.load("core/util.js", "core/segmented.js");
    p.run(`
        function row(chosen) {
            const group = el("div", { className: "chips" });
            for (const name of ["Income", "Expense", "Transfer"]) {
                const b = el("button", { className: "chip" + (name === chosen ? " active" : ""), textContent: name });
                b.focus = () => { document.activeElement = b; }; b.click = () => b.fire("click");
                b.addEventListener("click", () => { group.children.forEach(x => x.classList.toggle("active", x === b)); picked.push(name); });   // the page's own handler
                group.append(b);
            }
            return group;
        }
        var picked = [];
    `);
    return p;
}

test("the row becomes a radio group of radios, one checked and only that one in the Tab order", () => {
    const p = page();
    p.run(`var g = row("Expense"); enhanceSegmented(g, { label: "Kind of transaction" }); 0`);
    assert.equal(p.run(`g.getAttribute("role")`), "radiogroup");
    assert.equal(p.run(`g.getAttribute("aria-label")`), "Kind of transaction");
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("role"))`), ["radio", "radio", "radio"]);
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("aria-checked"))`), ["false", "true", "false"]);
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("tabindex"))`), ["-1", "0", "-1"]);
});

test("the arrow keys move to the next choice and choose it through the page's own click handler; Home and End go to the ends", () => {
    const p = page();
    p.run(`var g = row("Expense"); enhanceSegmented(g); document.activeElement = g.children[1]; 0`);
    const press = key => p.run(`g.fire("keydown", { key: ${JSON.stringify(key)}, preventDefault() {} })`);
    press("ArrowRight");
    assert.deepEqual(p.run("picked"), ["Transfer"]);
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("aria-checked"))`), ["false", "false", "true"]);
    press("ArrowRight");
    assert.deepEqual(p.run("picked"), ["Transfer", "Income"], "wraps round");
    press("ArrowLeft");
    assert.equal(p.run("picked[picked.length - 1]"), "Transfer");
    press("Home");
    assert.equal(p.run("picked[picked.length - 1]"), "Income");
    press("End");
    assert.equal(p.run("picked[picked.length - 1]"), "Transfer");
});

test("a click keeps the roles in step, and a hidden or disabled choice is skipped", () => {
    const p = page();
    p.run(`var g = row("Income"); enhanceSegmented(g); g.children[1].classList.add("hidden"); document.activeElement = g.children[0]; g.children[2].click(); g.fire("click"); 0`);
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("aria-checked"))`), ["false", "false", "true"]);
    p.run(`document.activeElement = g.children[0]; g.fire("keydown", { key: "ArrowRight", preventDefault() {} }); 0`);
    assert.equal(p.run("picked[picked.length - 1]"), "Transfer", "Expense is hidden, so the next is Transfer");
});

test("aria-pressed is removed: a radio is not a toggle button", () => {
    const p = page();
    p.run(`var g = row("Income"); g.children[0].setAttribute("aria-pressed", "true"); enhanceSegmented(g); 0`);
    assert.equal(p.run(`g.children[0].hasAttribute("aria-pressed")`), false);
    assert.equal(p.run(`g.children[0].getAttribute("aria-checked")`), "true", "it still knows it is the chosen one");
});

test("segmented() builds a new row from options and reports the choice", () => {
    const p = page();
    p.run(`var got = []; var g = segmented({ options: [{ value: "m", label: "Monthly" }, { value: "y", label: "Annually" }], value: "m", onChange: v => got.push(v), label: "Period" }); 0`);
    assert.equal(p.run(`g.getAttribute("role")`), "radiogroup");
    p.run(`g.children[1].fire("click"); 0`);
    assert.deepEqual(p.run("got"), ["y"]);
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("aria-checked"))`), ["false", "true"]);
});

test("when the page moves focus away on a choice (into its form), the next arrow key goes on from the chosen button and focus stays on the choices", () => {
    const p = page();
    p.run(`var g = row("Expense"); var other = el("input"); other.focus = () => { document.activeElement = other; };
        g.children.forEach(b => b.addEventListener("click", () => other.focus()));   // what switching the kind does: focus goes to the amount
        enhanceSegmented(g); document.activeElement = g.children[1];
        g.fire("keydown", { key: "ArrowRight", preventDefault() {} }); 0`);
    assert.equal(p.run("picked[picked.length - 1]"), "Transfer");
    assert.equal(p.run("document.activeElement === g.children[2]"), true, "focus is on the chosen radio, not in the form");
    p.run(`g.fire("keydown", { key: "ArrowLeft", preventDefault() {} }); 0`);
    assert.equal(p.run("picked[picked.length - 1]"), "Expense", "ArrowLeft goes back one, not round to the end");
    assert.deepEqual(p.run(`g.children.map(b => b.getAttribute("aria-checked"))`), ["false", "true", "false"]);
});

