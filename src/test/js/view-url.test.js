const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* The address bar follows the view (core/view-url.js): Back, Forward, a reload and a bookmark all land on the view the address names. */
function page({ withHistory = true } = {}) {
    const p = createPage().load("core/view-url.js");
    if (withHistory) p.run(`var history = { entries: [], pushState(state, title, url) { this.entries.push(url); location.hash = url; } }; location.hash = ""; 0`);
    return p;
}
const at = (p, hash) => p.run(`location.hash = ${JSON.stringify(hash)}; viewOfUrl()`);

test("the address names the view: no hash is the Calendar, #/budgets is Budgets, and an open level is still Accounts", () => {
    const p = page();
    assert.equal(at(p, ""), "calendar");
    assert.equal(at(p, "#/budgets"), "budgets");
    assert.equal(at(p, "#/networth"), "networth");
    assert.equal(at(p, "#/accounts/level"), "accounts");
    assert.equal(at(p, "#budgets"), "budgets", "the slash is optional");
});

test("an address that names no view, or something else, is the Calendar and never throws", () => {
    const p = page();
    for (const hash of ["#/", "#/nonsense", "#section-2", "#/__proto__", "#/level"]) assert.equal(at(p, hash), "calendar", hash);
});

test("showing a view adds one history entry, and the same view twice adds none", () => {
    const p = page();
    p.run(`recordViewInUrl("budgets"); recordViewInUrl("budgets"); recordViewInUrl("accounts"); 0`);
    assert.deepEqual(p.run("history.entries"), ["#/budgets", "#/accounts"]);
});

test("an open level is its own entry, so Back from it shows the level tiles", () => {
    const p = page();
    p.run(`recordViewInUrl("accounts"); recordViewInUrl("level"); 0`);
    assert.deepEqual(p.run("history.entries"), ["#/accounts", "#/accounts/level"]);
    assert.equal(p.run("viewOfUrl()"), "accounts");
});

test("the Calendar, the page with no hash, adds nothing at the start and an entry when you come back to it", () => {
    const p = page();
    p.run(`recordViewInUrl("calendar"); 0`);
    assert.deepEqual(p.run("history.entries"), [], "already there: the address is empty");
    p.run(`recordViewInUrl("stats"); recordViewInUrl("calendar"); 0`);
    assert.deepEqual(p.run("history.entries"), ["#/stats", "#/calendar"]);
});

test("where there is no history to write to, nothing happens and nothing throws", () => {
    const p = page({ withHistory: false });
    assert.equal(p.run("canUseUrl()"), false);
    p.run(`recordViewInUrl("budgets"); 0`);
    assert.equal(p.run("typeof history"), "undefined");
});
