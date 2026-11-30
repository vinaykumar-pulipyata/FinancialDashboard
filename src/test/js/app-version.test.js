const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* The version in the header's top right corner comes from GET /api/version. */
function page(fetch) {
    const p = createPage({ fetch }).load("core/util.js", "core/client-log.js", "panels/app-version.js");
    p.run(`var logged = [];
        function clientLog(level, event) { logged.push(event); }`);
    return p;
}
const answer = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });

test("it shows the version with a v in front", async () => {
    const p = page(answer(200, { version: "0.1.1" }));
    await p.raw("initAppVersion()");
    assert.equal(p.node("appVersion").textContent, "v0.1.1");
});

test("a version that already starts with v is not shown as vv", async () => {
    const p = page(answer(200, { version: "v0.2.0" }));
    await p.raw("initAppVersion()");
    assert.equal(p.node("appVersion").textContent, "v0.2.0");
});

test("when the call fails the corner stays empty and the page logs a code, not the message", async () => {
    const p = page(answer(500, { error: "secret" }));
    await p.raw("initAppVersion()");
    assert.ok(!p.node("appVersion").textContent, "nothing was written");
    assert.deepEqual(p.run("logged"), ["version.load-failed"]);
});
