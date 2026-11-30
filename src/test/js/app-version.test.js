const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Menu > About shows the version and the day it was published when the mouse rests on it (its item). */
function page(fetch) {
    const p = createPage({ fetch }).load("core/util.js", "core/client-log.js", "panels/app-version.js");
    p.run(`var logged = [];
        function clientLog(level, event) { logged.push(event); }`);
    return p;
}
const answer = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });
const about = p => p.node("aboutText");
const tip = p => p.node("aboutButton").title;

test("the About items name the version and, on another line, the published day", async () => {
    const p = page(answer(200, { version: "0.1.1", published: "2026-11-30" }));
    await p.raw("initAppVersion()");
    assert.equal(about(p).textContent, "Version 0.1.1");
    assert.equal(tip(p), "Version 0.1.1");
    assert.equal(p.node("aboutPublished").textContent, "Published 30 Nov 2026", "the day is on a line of its own");
    assert.equal(p.node("aboutPublishedButton").hidden, false);
});

test("a version that already starts with v is not shown as vv, and no date is left out quietly", async () => {
    const p = page(answer(200, { version: "v0.2.0", published: "" }));
    await p.raw("initAppVersion()");
    assert.equal(about(p).textContent, "Version 0.2.0");
    assert.notEqual(p.node("aboutPublishedButton").hidden, false, "no day, no second line");
});

test("when the call fails the item keeps its plain text and the page logs a code, not the message", async () => {
    const p = page(answer(500, { error: "secret" }));
    await p.raw("initAppVersion()");
    assert.ok(!about(p).textContent, "nothing was written over the page's own text");
    assert.deepEqual(p.run("logged"), ["version.load-failed"]);
});
