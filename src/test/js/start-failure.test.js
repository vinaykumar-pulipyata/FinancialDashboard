const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* A failed start (core/start-failure.js): the cause and a way to try again, in an alert under the title, in place of a calendar that looks merely empty. */
/* all the text under a node: an element's own text, or its children's (a string child is text). */
const textOf = n => typeof n === "string" ? n : (n.textContent ?? (n.children || []).map(textOf).join(""));

function page() {
    const p = createPage().load("core/util.js", "core/start-failure.js");
    p.run(`var reloads = 0; location.reload = () => { reloads++; };
        var page = document.createElement("div"), banner = document.getElementById("backupBanner"); page.append(banner); 0`);
    return p;
}

test("the alert goes in just above the backup bar, as an alert, with the real cause and what to do", () => {
    const p = page();
    p.run(`showStartFailure(new Error("The database is not reachable")); 0`);
    const kids = p.raw("page").children;
    assert.equal(kids.length, 2, "one new element beside the backup bar");
    const [alert, banner] = kids;
    assert.equal(banner, p.node("backupBanner"), "the backup bar is still there, after it");
    assert.equal(alert.getAttribute("role"), "alert");
    assert.match(alert.className, /backup-banner error start-failure/, "the existing error banner, not a new component");
    const text = textOf(alert);
    assert.match(text, /The dashboard could not load\./);
    assert.match(text, /The database is not reachable\. Check/, "the cause ends with a full stop before the advice");
    assert.match(text, /Check that the app is still running, then try again\./);
});

test("the views that cannot work without the data are hidden, so the alert is not mistaken for an empty month", () => {
    const p = page();
    assert.notEqual(p.node("main").hidden, true);
    p.run(`showStartFailure(new Error("x")); 0`);
    assert.equal(p.node("main").hidden, true);
});

test("Try again is a real button and reloads the page", () => {
    const p = page();
    p.run(`showStartFailure(new Error("x")); 0`);
    const [alert] = p.raw("page").children;
    const [button] = alert.find(n => n.tag === "button");
    assert.equal(button.type, "button");
    assert.equal(button.textContent, "Try again");
    assert.equal(p.run("reloads"), 0, "nothing reloads until it is pressed");
    button.fire("click");
    assert.equal(p.run("reloads"), 1);
});

test("a cause that already ends in a full stop or a question mark does not get a second one", () => {
    const p = page();
    p.run(`showStartFailure(new Error("Could not reach the server.")); 0`);
    const [alert] = p.raw("page").children;
    assert.match(textOf(alert), /Could not reach the server\. Check that/);
    assert.doesNotMatch(textOf(alert), /\.\./);
});

test("the cause is shown as text, never as markup", () => {
    const p = page();
    p.run(`showStartFailure(new Error("<img src=x onerror=boom()>")); 0`);
    const [alert] = p.raw("page").children;
    assert.equal(alert.find(n => n.tag === "img").length, 0);
    assert.match(textOf(alert), /<img src=x onerror=boom\(\)>/);
});
