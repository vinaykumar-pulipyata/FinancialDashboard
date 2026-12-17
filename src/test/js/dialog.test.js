const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Dialogs: focus in, Tab kept inside, the page behind made inert, Escape, focus back, nesting, the screen lock on top, and the
   confirm and prompt questions that replace the browser's own. A test page has no layout and no MutationObserver, so the page's state
   changes are followed with syncDialog(), which is what the observer calls. */
function page() {
    const p = createPage();
    p.run(`var sent = [];
        var docKeys = [], docFocus = []; document.addEventListener = (type, fn) => { if (type === "keydown") docKeys.push(fn); if (type === "focusin") docFocus.push(fn); };
        document.body.children = [];`);
    p.load("core/util.js", "core/client-log.js", "core/focus.js", "core/hold-to-delete.js", "core/dialog.js");
    p.run(`
        function api(path, options) { sent.push(options.body); return Promise.resolve(null); }   // after util.js, which has the real one
        // what can take focus in a test page: buttons and inputs
        focusableIn = root => root.find(n => (n.tag === "button" || n.tag === "input") && !n.classList.contains("hidden"));
        var ids = {};
        function mk(tag, props, ...kids) { const n = el(tag, props, ...kids); n.focus = () => { document.activeElement = n; docFocus.forEach(fn => fn({ target: n })); }; n.click = () => n.fire("click"); if (props && props.id) ids[props.id] = n; return n; }
        document.getElementById = id => ids[id] || null;
        // a popup like the page's own: overlay > modal > header (h2, close) + body (fields) + footer (buttons)
        function popup(id, { lock = false, closable = true } = {}) {
            const close = mk("button", { id: id + "Close", className: "modal-close" + (closable ? "" : " hidden") });
            const first = mk("input", { id: id + "First" }), second = mk("input", { id: id + "Second" }), save = mk("button", { id: id + "Save" });
            const overlay = mk("div", { id, className: "modal-overlay hidden" + (lock ? " lock-screen" : "") },
                mk("div", { className: "modal" }, mk("div", { className: "modal-header" }, mk("h2", {}, "Title"), close),
                    mk("div", { className: "modal-body" }, first, second), mk("div", { className: "modal-footer" }, save)));
            close.addEventListener("click", () => { overlay.classList.add("hidden"); syncDialog(overlay); });
            document.body.append(overlay);
            return { overlay, close, first, second, save };
        }
        function openIt(d) { d.overlay.classList.remove("hidden"); syncDialog(d.overlay); }
        function key(k, extra = {}) { const e = { key: k, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra }; docKeys.forEach(fn => fn(e)); return e; }
        var container = mk("div", { id: "dashboardContainer" }); var toasts = mk("div", { id: "toastRegion" });
        document.body.append(container, toasts);
        var openerButton = mk("button", { id: "opener" }); container.append(openerButton);
    `);
    return p;
}

test("a popup becomes a dialog: role, modal flag and a name from its heading", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs()`);
    assert.equal(p.run(`d.overlay.querySelector(".modal").getAttribute("role")`), "dialog");
    assert.equal(p.run(`d.overlay.querySelector(".modal").getAttribute("aria-modal")`), "true");
    const labelled = p.run(`d.overlay.querySelector(".modal").getAttribute("aria-labelledby")`);
    assert.equal(labelled, "aOverlayHeading");
    assert.equal(p.run(`d.overlay.querySelector("h2").id`), "aOverlayHeading");
});

test("opening a dialog moves focus to its first field (not its close button), and the page behind becomes inert", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs(); openerButton.focus(); openIt(d)`);
    assert.equal(p.run("document.activeElement === d.first"), true);
    assert.equal(p.run("container.inert"), true, "the page behind cannot be reached");
    assert.ok(!p.run("toasts.inert"), "toasts stay usable");
    assert.ok(!p.run("d.overlay.inert"));
    assert.equal(p.run("openDialogs().length"), 1);
});

test("a field the panel focused itself keeps the focus", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs(); d.overlay.classList.remove("hidden"); d.second.focus(); syncDialog(d.overlay)`);
    assert.equal(p.run("document.activeElement === d.second"), true);
});

test("Tab from the last stop goes to the first, and Shift+Tab from the first goes to the last", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs(); openIt(d)`);
    p.run(`d.save.focus(); var e1 = key("Tab")`);
    assert.equal(p.run("e1.defaultPrevented"), true);
    assert.equal(p.run("document.activeElement === d.close"), true, "round to the first stop");
    p.run(`var e2 = key("Tab", { shiftKey: true })`);
    assert.equal(p.run("e2.defaultPrevented"), true);
    assert.equal(p.run("document.activeElement === d.save"), true, "back round to the last stop");
    p.run(`d.first.focus(); var e3 = key("Tab")`);
    assert.equal(p.run("e3.defaultPrevented"), false, "in the middle the browser moves on by itself");
});

test("Escape presses the dialog's close button, and focus goes back to what opened it", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs(); openerButton.focus(); openIt(d); var e = key("Escape")`);
    assert.equal(p.run("e.defaultPrevented"), true);
    assert.equal(p.run(`d.overlay.classList.contains("hidden")`), true);
    assert.equal(p.run("document.activeElement === openerButton"), true, "focus is back on the trigger");
    assert.equal(p.run("container.inert"), false, "the page is reachable again");
    assert.equal(p.run("openDialogs().length"), 0);
});

test("Escape does nothing in a dialog whose close button is hidden (the first-run password) and does not override a key already handled", () => {
    const p = page();
    p.run(`var d = popup("aOverlay", { closable: false }); initDialogs(); openIt(d); var e = key("Escape")`);
    assert.equal(p.run(`d.overlay.classList.contains("hidden")`), false, "it cannot be skipped");
    const q = page();
    q.run(`var d = popup("bOverlay"); initDialogs(); openIt(d); var e = key("Escape", { defaultPrevented: true })`);
    assert.equal(q.run(`d.overlay.classList.contains("hidden")`), false, "an inner field that used Escape already keeps the dialog open");
});

test("dialogs on top of each other: only the top one answers, and closing restores focus step by step", () => {
    const p = page();
    p.run(`var a = popup("aOverlay"), b = popup("bOverlay"); initDialogs(); openerButton.focus(); openIt(a); a.save.focus(); openIt(b)`);
    assert.equal(p.run("a.overlay.inert"), true, "the dialog underneath is inert while another is on top");
    assert.equal(p.run("b.overlay.inert"), false);
    assert.equal(p.run("document.activeElement === b.first"), true);
    p.run(`key("Escape")`);
    assert.equal(p.run(`b.overlay.classList.contains("hidden")`), true);
    assert.equal(p.run(`a.overlay.classList.contains("hidden")`), false, "Escape closed only the top dialog");
    assert.equal(p.run("a.overlay.inert"), false, "the dialog under it is live again");
    assert.equal(p.run("document.activeElement === a.save"), true, "focus is back where it was in the first dialog");
    assert.equal(p.run("container.inert"), true, "the page is still behind a dialog");
    p.run(`key("Escape")`);
    assert.equal(p.run("document.activeElement === openerButton"), true);
    assert.equal(p.run("container.inert"), false);
});

test("the screen lock is always the top dialog: nothing under it can be reached, Escape does not close it, and a dialog opened while it is up stays under it", () => {
    const p = page();
    p.run(`var a = popup("aOverlay"), lock = popup("lockOverlay", { lock: true, closable: false }), c = popup("cOverlay"); initDialogs();
        openerButton.focus(); openIt(a); openIt(lock);`);
    assert.equal(p.run("a.overlay.inert"), true, "the dialog under the lock cannot be reached");
    assert.equal(p.run("container.inert"), true);
    assert.equal(p.run("toasts.inert"), true, "a message under the lock cannot be read or reached either");
    assert.equal(p.run("lock.overlay.inert"), false);
    assert.equal(p.run("document.activeElement === lock.first"), true);
    p.run(`key("Escape")`);
    assert.equal(p.run(`lock.overlay.classList.contains("hidden")`), false, "Escape never unlocks");
    p.run(`openIt(c)`);   // something opens a dialog while locked
    assert.deepEqual(p.run("openDialogs().map(o => o.id)"), ["aOverlay", "cOverlay", "lockOverlay"], "it is placed under the lock");
    assert.equal(p.run("c.overlay.inert"), true, "and cannot be reached either");
    assert.equal(p.run("lock.overlay.inert"), false);
    p.run(`lock.overlay.classList.add("hidden"); syncDialog(lock.overlay)`);   // unlocked
    assert.equal(p.run("c.overlay.inert"), false, "after unlocking the top dialog answers again");
    assert.ok(!p.run("toasts.inert"), "and the messages are usable again");
    assert.equal(p.run("a.overlay.inert"), true);
});

test("Tab inside the lock stays in the lock", () => {
    const p = page();
    p.run(`var lock = popup("lockOverlay", { lock: true, closable: false }); initDialogs(); openIt(lock); lock.save.focus(); var e = key("Tab")`);
    assert.equal(p.run("e.defaultPrevented"), true);
    assert.equal(p.run("document.activeElement === lock.first"), true);
});

/* ---------- confirmDialog and promptDialog ---------- */

function askPage() {
    const p = page();
    p.run(`
        var confirm = popup("confirmOverlay");
        ids.confirmTitle = mk("h2", { id: "confirmTitle" }); ids.confirmMessage = mk("p", { id: "confirmMessage" });
        ids.confirmOk = mk("button", { id: "confirmOk" }); ids.confirmCancel = mk("button", { id: "confirmCancel" }); ids.confirmClose = confirm.close;
        ids.confirmInputField = mk("div", { id: "confirmInputField" }); ids.confirmInputLabel = mk("label", { id: "confirmInputLabel" }); ids.confirmInput = mk("input", { id: "confirmInput" });
        ids.confirmInput.select = () => {}; initDialogs();
        function answerOf(promise) { var box = { done: false }; promise.then(v => { box.done = true; box.value = v; }); return box; }
    `);
    return p;
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test("confirmDialog resolves true only when the main button is pressed", async () => {
    const p = askPage();
    p.run(`var a = answerOf(confirmDialog({ message: "Delete this?", confirmLabel: "Delete", danger: true }))`);
    await settle();
    assert.equal(p.run(`ids.confirmMessage.textContent`), "Delete this?");
    assert.equal(p.run(`ids.confirmOk.textContent`), "Delete");
    assert.equal(p.run(`ids.confirmOk.classList.contains("btn-danger")`), true, "a destructive question has a red button");
    assert.equal(p.run("document.activeElement === ids.confirmCancel"), true, "and the safe button has the focus");
    p.run(`ids.confirmOk.click()`);
    await settle();
    assert.deepEqual(p.run("[a.done, a.value]"), [true, true]);
    assert.equal(p.run(`confirm.overlay.classList.contains("hidden")`), true);
});

test("Cancel, the X and Escape all answer no, so a cancelled confirmation never runs the action", async () => {
    const p = askPage();
    for (const how of [`ids.confirmCancel.click()`, `ids.confirmClose.click()`, `key("Escape")`]) {
        p.run(`var ran = false; (async () => { if (!(await confirmDialog({ message: "Delete?", danger: true }))) return; ran = true; })();`);
        await settle();   // the question opens
        p.run(how);
        await settle();
        assert.equal(p.run("ran"), false, how);
        assert.equal(p.run(`confirm.overlay.classList.contains("hidden")`), true, how);
    }
});

test("a question that cannot be asked (no dialog on the page) answers no and logs a code, so nothing happens by accident", async () => {
    const p = page();
    p.run(`function answerOf(promise) { var box = { done: false }; promise.then(v => { box.done = true; box.value = v; }); return box; }; var r = answerOf(confirmDialog({ message: "Delete?" }))`);
    await settle();
    assert.deepEqual(p.run("[r.done, r.value]"), [true, false]);
    assert.deepEqual(p.run("sent"), [{ level: "ERROR", event: "dialog.ask-missing", detail: "" }]);
});

test("promptDialog resolves with the text typed, and with null when cancelled", async () => {
    const p = askPage();
    p.run(`var a = answerOf(promptDialog({ message: "Name of the folder", label: "Folder name", value: "Recipes" }))`);
    await settle();
    assert.equal(p.run("ids.confirmInput.value"), "Recipes");
    assert.equal(p.run("ids.confirmInputLabel.textContent"), "Folder name");
    assert.equal(p.run(`ids.confirmInputField.classList.contains("hidden")`), false);
    assert.equal(p.run("document.activeElement === ids.confirmInput"), true);
    p.run(`ids.confirmInput.value = "Study"; ids.confirmOk.click()`);
    await settle();
    assert.deepEqual(p.run("[a.done, a.value]"), [true, "Study"]);
    p.run(`var b = answerOf(promptDialog({ label: "Folder name" }))`);
    await settle();
    p.run(`ids.confirmCancel.click()`);
    await settle();
    assert.deepEqual(p.run("[b.done, b.value]"), [true, null]);
});

test("Enter in the prompt's field answers it", async () => {
    const p = askPage();
    p.run(`var a = answerOf(promptDialog({ label: "Name", value: "x" }))`);
    await settle();
    p.run(`ids.confirmInput.value = "Done"; ids.confirmInput.fire("keydown", { key: "Enter" })`);
    await settle();
    assert.deepEqual(p.run("[a.done, a.value]"), [true, "Done"]);
});

test("a second question waits for the first to be answered, in order", async () => {
    const p = askPage();
    p.run(`var order = []; var first = confirmDialog({ message: "first" }).then(v => order.push("first:" + v)); var second = confirmDialog({ message: "second" }).then(v => order.push("second:" + v));`);
    await settle();
    assert.equal(p.run("ids.confirmMessage.textContent"), "first");
    p.run(`ids.confirmOk.click()`);
    await settle(); await settle();
    assert.equal(p.run("ids.confirmMessage.textContent"), "second");
    p.run(`ids.confirmCancel.click()`);
    await settle();
    assert.deepEqual(p.run("order"), ["first:true", "second:false"]);
});

test("the question's text is set as text, never as markup", async () => {
    const p = askPage();
    p.run(`confirmDialog({ title: "<b>t</b>", message: "<img src=x onerror=alert(1)>" })`);
    await settle();
    assert.equal(p.run("ids.confirmMessage.textContent"), "<img src=x onerror=alert(1)>");
    assert.equal(p.run("ids.confirmMessage.children.length"), 0);
});

test("a panel that moves focus into its popup the moment it shows it (before the dialog code hears of it) still gives focus back to the button that opened it", () => {
    const p = page();
    p.run(`var d = popup("aOverlay"); initDialogs(); openerButton.focus();
        d.overlay.classList.remove("hidden"); d.second.focus();   // what the panels do: show, then focus a field
        syncDialog(d.overlay); key("Escape")`);
    assert.equal(p.run("document.activeElement === openerButton"), true, "the trigger, not the page");
    assert.equal(p.run("container.inert"), false);
});

test("the opener of a dialog opened from inside another dialog is the control inside the first one", () => {
    const p = page();
    p.run(`var a = popup("aOverlay"), b = popup("bOverlay"); initDialogs(); openIt(a); a.save.focus();
        b.overlay.classList.remove("hidden"); b.first.focus(); syncDialog(b.overlay); key("Escape")`);
    assert.equal(p.run("document.activeElement === a.save"), true);
});

