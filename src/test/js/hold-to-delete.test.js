/* Hold to delete (js/core/hold-to-delete.js): every Delete button acts only after being held for 1.5 seconds. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");

const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");

function pageHold() {
    const p = createPage();
    p.load("core/util.js", "core/hold-to-delete.js", "core/dialog.js");
    p.run(`var handlers = {}, frames = [], clock = 0, toasts = [], clicks = 0, asked = 0;
        document.addEventListener = (type, fn, options) => { handlers[type + (options === true ? ":capture" : "")] = fn; };
        requestAnimationFrame = fn => { frames.push(fn); return frames.length; }; cancelAnimationFrame = id => { frames[id - 1] = null; };
        var performance = { now: () => clock };
        toast = message => toasts.push(message);
        initHoldToDelete();`);
    const button = p.raw("document.createElement('button')");
    button.dataset = {};
    button.style = { set: {}, setProperty(k, v) { this.set[k] = v; } };
    button.closest = () => button;
    button.contains = other => other === button;
    button.disabled = false;
    button.isConnected = true;
    button.click = () => { p.run("clicks++"); (button.listeners.click || []).forEach(fn => fn({ target: button })); };
    return { p, button, h: p.raw("handlers") };
}
const tick = (p, ms) => { p.run(`clock += ${ms}`); const fns = p.raw("frames").splice(0); fns.forEach(fn => fn && fn(p.run("clock"))); };
const hold = (p, ms, step = 100) => { for (let t = 0; t < ms; t += step) tick(p, step); };

test("holding a Delete button for 1.5 seconds runs its action once, as a click; the fill grows with the hold", () => {
    const { p, button, h } = pageHold();
    let acted = 0;
    button.addEventListener("click", () => acted++);
    h.pointerdown({ target: button, button: 0 });
    hold(p, 700);
    const mid = parseFloat(button.style.set["--hold"]);
    assert.ok(mid > 0.4 && mid < 0.55, "about half way after 0.7s: " + mid);
    assert.equal(button.classList.contains("holding"), true);
    assert.equal(acted, 0, "not yet");
    hold(p, 900);
    assert.equal(acted, 1, "done after 1.5s: the action ran once");
    assert.equal(button.style.set["--hold"], "0.000", "and the button empties again");
    assert.equal(button.classList.contains("holding"), false);
    h.pointerup({});
    tick(p, 100);
    assert.equal(acted, 1, "letting go afterwards does not run it again");
});

test("letting go early, moving off the button or tabbing away stops it and runs nothing", () => {
    for (const stop of [h => h.pointerup({}), h => h.pointercancel({}), (h, b) => h.pointerout({ relatedTarget: null }), h => h.focusout({}), h => h.visibilitychange({})]) {
        const { p, button, h } = pageHold();
        let acted = 0;
        button.addEventListener("click", () => acted++);
        h.pointerdown({ target: button, button: 0 });
        hold(p, 1000);
        stop(h, button);
        hold(p, 2000);
        assert.equal(acted, 0);
        assert.equal(button.classList.contains("holding"), false, "emptied");
    }
});

test("a plain click does nothing but remind how it works (once in a few seconds); the held one is the only one let through", () => {
    const { p, button, h } = pageHold();
    let acted = 0, prevented = 0, stopped = 0;
    button.addEventListener("click", () => acted++);
    const click = () => h["click:capture"]({ target: button, preventDefault() { prevented++; }, stopImmediatePropagation() { stopped++; } });
    click();
    assert.equal(prevented, 1);
    assert.equal(stopped, 1, "the button's own handler never hears it");
    assert.equal(p.run("toasts.length"), 1);
    assert.match(p.run("toasts[0]"), /hold the button for 1\.5 seconds/i);
    p.run("clock += 1000"); click();
    assert.equal(p.run("toasts.length"), 1, "not nagged again straight away");
    p.run("clock += 4000"); click();
    assert.equal(p.run("toasts.length"), 2);
    assert.equal(acted, 0);
    button.holdPass = true;
    click();   // what the finished hold does
    assert.equal(prevented, 3, "the guard did not touch it again");
});

test("the keyboard works the same: hold Enter or Space for 1.5 seconds; repeats and other keys do nothing; letting go stops it", () => {
    const { p, button, h } = pageHold();
    let acted = 0, prevented = 0;
    button.addEventListener("click", () => acted++);
    h.keydown({ target: button, key: "a" });
    h.keydown({ target: button, key: "Enter", repeat: true });
    hold(p, 2000);
    assert.equal(acted, 0, "another key, or a repeat, starts nothing");
    h.keydown({ target: button, key: "Enter", preventDefault() { prevented++; } });
    assert.equal(prevented, 1, "the key's own click is held back");
    hold(p, 600);
    h.keyup({ key: "Enter" });
    hold(p, 2000);
    assert.equal(acted, 0, "let go early");
    h.keydown({ target: button, key: " ", preventDefault() {} });
    hold(p, 1600);
    assert.equal(acted, 1, "held to the end");
});

test("a disabled or busy button cannot be held, and a button that is redrawn away while held is let go", () => {
    const off = pageHold();
    off.button.disabled = true;
    off.h.pointerdown({ target: off.button, button: 0 });
    assert.equal(off.p.raw("frames").length, 0);
    const busy = pageHold();
    busy.button.getAttribute = name => (name === "aria-busy" ? "true" : undefined);
    busy.h.pointerdown({ target: busy.button, button: 0 });
    assert.equal(busy.p.raw("frames").length, 0);
    const gone = pageHold();
    let acted = 0;
    gone.button.addEventListener("click", () => acted++);
    gone.h.pointerdown({ target: gone.button, button: 0 });
    hold(gone.p, 600);
    gone.button.isConnected = false;
    hold(gone.p, 2000);
    assert.equal(acted, 0);
    const right = pageHold();
    right.h.pointerdown({ target: right.button, button: 2 });
    assert.equal(right.p.raw("frames").length, 0, "a right click is not a hold");
});

test("the hold is the confirmation: the question a delete would ask is skipped once after a finished hold, and asked as usual otherwise", async () => {
    const { p, button, h } = pageHold();
    button.addEventListener("click", async () => { p.run("asked++"); });
    assert.equal(p.run("holdConfirmed()"), false, "nothing held yet");
    h.pointerdown({ target: button, button: 0 });
    hold(p, 1600);
    const yes = await p.raw("confirmDialog({ title: 'Delete?', danger: true })");
    assert.equal(yes, true, "answered yes without a dialog");
    assert.equal(p.run("holdConfirmed()"), false, "only once");
    // later, and for a question that is not a danger one, nothing is skipped
    h.pointerdown({ target: button, button: 0 });
    hold(p, 1600);
    p.run("clock += 3000");
    assert.equal(p.run("holdConfirmed()"), false, "too late: it belonged to the delete before");
});

test("every Delete button is covered: the dialogs' Delete and Remove, the bins on rows, a category's Delete, Delete folder, and the rest", () => {
    const code = read("js/core/hold-to-delete.js");
    assert.match(code, /const HOLD_SELECTOR = "\.btn-delete, \.reminder-delete, \.rates-delete, \[data-hold-delete\]";/);
    for (const [file, id] of [["panels/edit-account.html", "editAccountDelete"], ["panels/budget-form.html", "budgetDelete"], ["panels/person.html", "personDelete"], ["panels/reminder-form.html", "reminderDelete"], ["panels/transaction-form.html", "txnDelete"], ["panels/note-form.html", "noteDelete"]]) {
        assert.match(read(file), new RegExp(`class="btn btn-delete[^"]*" id="${id}"`), id);
    }
    for (const file of ["js/panels/my-reminders.js", "js/panels/reminders-view.js"]) assert.match(read(file), /className: "reminder-delete"/, file);
    assert.match(read("js/panels/exchange-rates.js"), /className: "rates-delete"/);
    for (const file of ["js/panels/categories.js", "js/panels/notes.js", "js/panels/jewellery.js", "js/panels/ledger.js", "js/panels/recurring-deposits.js", "js/panels/portfolio.js", "js/panels/split-block.js"]) {
        assert.match(read(file), /setAttribute\("data-hold-delete", ""\)/, file);
    }
    assert.match(read("js/app.js"), /step\(initHoldToDelete\)/);
});

test("the fill is the theme's own red, changes no size, and is there for touch and keyboard too", () => {
    const css = read("css/components.css");
    const rule = css.match(/\.holding \{[^}]*\}/)[0];
    assert.match(rule, /background-color: color-mix\(in srgb, var\(--color-neg-fill\) calc\(var\(--hold, 0\) \* 100%\), transparent\)/);
    assert.match(rule, /color: color-mix\(in srgb, var\(--color-on-accent\) calc\(var\(--hold, 0\) \* 100%\), var\(--color-neg\)\)/);
    assert.doesNotMatch(rule, /\b(width|height|padding|margin)\s*:/, "no size");
    assert.match(css, /-webkit-touch-callout: none; touch-action: manipulation;/);
    assert.doesNotMatch(css.slice(css.indexOf("Hold to delete")), /#[0-9a-fA-F]{3,8}\b/);
});
