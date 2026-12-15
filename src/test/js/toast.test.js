const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Toasts: short messages, an error that stays, repeats counted, text only. */
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function page() {
    const p = createPage();
    p.load("core/util.js", "core/client-log.js", "core/icons.js", "core/toast.js");
    p.run(`function api() { return Promise.resolve(null); }; 0`);
    return p;
}
const toasts = p => p.node("toastRegion").children;

test("a message is shown as text in a status region, with a name for its close button and an icon hidden from screen readers", () => {
    const p = page();
    p.run(`toast("Saved"); 0`);
    const [t] = toasts(p);
    assert.equal(t.getAttribute("role"), "status");
    assert.equal(p.run(`document.getElementById("toastRegion").getAttribute("aria-live")`), undefined, "the region is created by the page's own markup or by toast.js; a test page hands one back");
    const texts = t.find(n => n.className === "toast-text");
    assert.equal(texts[0].textContent, "Saved");
    const close = t.find(n => n.tag === "button")[0];
    assert.equal(close.getAttribute("aria-label"), "Dismiss message");
    assert.equal(t.find(n => n.tag === "svg")[0].getAttribute("aria-hidden"), "true");
});

test("an error is an alert and stays until it is closed: it is not removed by time", async () => {
    const p = page();
    p.run(`toastError("The transfer could not be saved: not enough money in Savings", { duration: 5 }); 0`);
    const [t] = toasts(p);
    assert.equal(t.getAttribute("role"), "alert");
    await wait(60);
    assert.equal(toasts(p).length, 1, "still there");
    t.find(n => n.tag === "button")[0].fire("click");
    assert.equal(toasts(p).length, 0, "gone once closed");
});

test("a message that is not an error goes after its time, and stays while the pointer is on it", async () => {
    const p = page();
    p.run(`toast("Note saved", { duration: 30 }); 0`);
    const [t] = toasts(p);
    t.fire("mouseenter");
    await wait(80);
    assert.equal(toasts(p).length, 1, "kept while hovered");
    t.fire("mouseleave");
    await wait(80);
    assert.equal(toasts(p).length, 0);
});

test("how long a message stays: five seconds, more for a longer text, never more than twelve", () => {
    const p = page();
    assert.equal(p.run(`toastDuration("Saved")`), 5000);
    assert.equal(p.run(`toastDuration("x".repeat(200))`), 9000);
    assert.equal(p.run(`toastDuration("x".repeat(2000))`), 12000);
});

test("the same message again is counted, not repeated", () => {
    const p = page();
    p.run(`toastError("Could not load the notes"); toastError("Could not load the notes"); toastError("Could not load the notes"); 0`);
    assert.equal(toasts(p).length, 1);
    const badge = toasts(p)[0].find(n => n.className === "toast-count")[0];
    assert.equal(badge.textContent, "×3");
    assert.equal(badge.hidden, false);
});

test("at most three timed messages are on screen, but an error is never pushed off by them", () => {
    const p = page();
    p.run(`toastError("A failed save"); for (let i = 1; i <= 5; i++) toast("message " + i, { duration: 60000 }); 0`);
    const shown = toasts(p).map(t => t.find(n => n.className === "toast-text")[0].textContent);
    assert.deepEqual(shown, ["A failed save", "message 3", "message 4", "message 5"]);
});

test("an action button (for example Undo) runs once and closes the message", () => {
    const p = page();
    p.run(`var undone = 0; toast("Deleted", { action: { label: "Undo", run: () => { undone++; } } }); 0`);
    const undo = toasts(p)[0].find(n => n.tag === "button" && n.textContent === "Undo")[0];
    undo.fire("click");
    assert.equal(p.run("undone"), 1);
    assert.equal(toasts(p).length, 0);
});

test("a message is text: markup in it is not read as markup", () => {
    const p = page();
    p.run(`toast("<img src=x onerror=alert(1)> Savings ₹5,000"); 0`);
    const text = toasts(p)[0].find(n => n.className === "toast-text")[0];
    assert.equal(text.textContent, "<img src=x onerror=alert(1)> Savings ₹5,000");
    assert.equal(text.children.length, 0);
});
