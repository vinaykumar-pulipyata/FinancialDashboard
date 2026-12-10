const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

/* Financial regression protection for the async confirmations that replaced the browser's confirm(): for every destructive action,
   "No" must do nothing at all (no request, nothing closed, nothing disabled), "Yes" must do exactly what it did before (the same request, then
   the same closing and refreshing), and a refusal from the server must still be shown, never swallowed. */
function page() {
    const p = createPage().load("core/constants.js", "core/util.js", "core/tooltip.js", "core/state.js", "core/currency.js", "panels/charts.js",
        "panels/emergency-fund.js", "panels/period-filter.js", "panels/summary.js", "panels/allocation.js", "panels/transaction-tags.js",
        "core/split-calc.js", "panels/split-form.js", "panels/transaction-form.js", "panels/ledger.js", "panels/edit-account.js", "panels/person.js",
        "panels/ring-fence.js");
    p.run(`function renderAccounts() {} function clientLog() {} var calls = [], refreshed = 0, failWith = null, errors = [], asked = [];
        function api(path, options) { calls.push({ path, method: options && options.method }); return failWith ? Promise.reject(new Error(failWith)) : Promise.resolve({}); }
        function refreshData() { refreshed++; return Promise.resolve(); }
        toastError = m => { errors.push(m); };
        function answer(yes) { confirmDialog = async options => { asked.push(options); return yes; }; }
        var bank = { id: 5, name: "Old bank", type: "BANK", level: 1, parentId: null, active: true, balance: 1500, openingBalance: 1000, currency: "INR", targetAmount: null, notes: null };`);
    return p;
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const closed = (p, id) => p.node(id).classList.contains("hidden");

/* ---- transaction ---- */

test("Delete transaction: No does nothing at all, Yes sends the one DELETE and then closes and refreshes, and a refusal is shown in the form", async () => {
    const p = page();
    p.run(`txn.editing = { id: 41 }; answer(false)`);
    await p.raw("deleteTransaction()");
    assert.deepEqual(p.run("calls"), [], "no request");
    assert.equal(p.run("refreshed"), 0);
    assert.equal(p.node("txnDelete").disabled, undefined, "the button was never disabled");
    assert.equal(p.run("asked.length"), 1);
    assert.equal(p.run("asked[0].danger"), true, "a delete asks as something that cannot be undone");
    assert.equal(p.run("asked[0].message"), "Delete this transaction? This cannot be undone.");

    p.run(`answer(true)`);
    await p.raw("deleteTransaction()");
    assert.deepEqual(p.run("calls"), [{ path: "/api/transactions/41", method: "DELETE" }]);
    assert.equal(p.run("refreshed"), 1);
    assert.equal(p.node("txnDelete").disabled, false, "the button is back");

    p.run(`calls = []; refreshed = 0; failWith = "This transaction is part of a settled split"`);
    await p.raw("deleteTransaction()");
    assert.deepEqual(p.run("calls"), [{ path: "/api/transactions/41", method: "DELETE" }]);
    assert.equal(p.run("refreshed"), 0, "nothing redrawn after a refusal");
    assert.equal(p.node("txnError").textContent, "This transaction is part of a settled split", "the server's own words, in the form");
});

test("nothing to delete: no question is asked", async () => {
    const p = page();
    p.run(`txn.editing = null; answer(true)`);
    await p.raw("deleteTransaction()");
    assert.equal(p.run("asked.length"), 0);
    assert.deepEqual(p.run("calls"), []);
});

/* ---- accounts and people ---- */

test("Delete account and Deactivate account: No sends nothing; Yes sends exactly the same request as before; a refusal stays in the window", async () => {
    const p = page();
    p.run(`initEditAccount(); answer(false); openEditAccount(bank)`);
    p.node("editAccountDelete").fire("click");
    await flush();
    p.node("editAccountToggle").fire("click");
    await flush();
    assert.deepEqual(p.run("calls"), [], "No to both: no request");
    assert.equal(p.run("refreshed"), 0);
    assert.equal(closed(p, "editAccountOverlay"), false, "the window stays open");
    assert.deepEqual(p.run("asked.map(a => a.confirmLabel)"), ["Delete", "Deactivate"]);

    p.run(`answer(true)`);
    p.node("editAccountToggle").fire("click");
    await flush();
    assert.deepEqual(p.run("calls"), [{ path: "/api/accounts/5/deactivate", method: "POST" }]);

    p.run(`calls = []; openEditAccount(bank); failWith = "It still has transactions"`);
    p.node("editAccountDelete").fire("click");
    await flush();
    assert.deepEqual(p.run("calls"), [{ path: "/api/accounts/5", method: "DELETE" }]);
    assert.equal(p.node("editAccountError").textContent, "It still has transactions");
});

test("Remove a person: No sends nothing, Yes sends the DELETE", async () => {
    const p = page();
    p.run(`editingPerson = { id: 9, name: "Ravi" }; answer(false)`);
    await p.raw("deletePerson()");
    assert.deepEqual(p.run("calls"), []);
    assert.match(p.run("asked[0].message"), /^Remove Ravi\? Anything they already owed goes back into "Earlier loans \(no name\)"\.$/);
    p.run(`answer(true)`);
    await p.raw("deletePerson()");
    assert.deepEqual(p.run("calls"), [{ path: "/api/borrowers/9", method: "DELETE" }]);
});

/* ---- Ledger and ring-fence ---- */

test("Delete a Ledger funding: No sends nothing; Yes deletes and refreshes; a refusal is shown as an error message that stays, with no refresh", async () => {
    const p = page();
    p.run(`answer(false)`);
    await p.raw("deleteLedgerFunding({ id: 12, amount: 7800 })");
    assert.deepEqual(p.run("calls"), []);
    assert.match(p.run("asked[0].message"), /^Delete this funding of ₹7,800\? The money it added to each bucket is taken back out\.$/);

    p.run(`answer(true)`);
    await p.raw("deleteLedgerFunding({ id: 12, amount: 7800 })");
    assert.deepEqual(p.run("calls"), [{ path: "/api/ledger/fundings/12", method: "DELETE" }]);
    assert.equal(p.run("refreshed"), 1);

    p.run(`calls = []; refreshed = 0; failWith = "A bucket has already used the money"`);
    await p.raw("deleteLedgerFunding({ id: 12, amount: 7800 })");
    assert.deepEqual(p.run("errors"), ["A bucket has already used the money"], "the refusal is reported, not swallowed");
    assert.equal(p.run("refreshed"), 0);
});

test("Release a ring fence: No sends nothing; Yes sends the DELETE; a refusal is reported", async () => {
    const p = page();
    p.run(`answer(false)`);
    await p.raw(`releaseRingFence(3, "Vacation")`);
    assert.deepEqual(p.run("calls"), []);
    p.run(`answer(true)`);
    await p.raw(`releaseRingFence(3, "Vacation")`);
    assert.deepEqual(p.run("calls"), [{ path: "/api/ring-fences/3", method: "DELETE" }]);
    p.run(`calls = []; failWith = "Not allowed"`);
    await p.raw(`releaseRingFence(3, "Vacation")`);
    assert.deepEqual(p.run("errors"), ["Not allowed"]);
});

/* ---- the order of things in a save ---- */

test("an Income that repays more than is owed asks first and sends nothing while the question is open; No stops the save; Yes goes on to save", async () => {
    const p = page();
    p.run(`loans = { borrowers: [{ id: 4, name: "Meera", owed: 1000 }] }; txn.editing = null; answer(false)`);
    const body = `{ amount: 5000, borrowerId: 4 }`;
    const category = `{ id: 77 }`;
    assert.equal(await p.raw(`confirmRepayment(${body}, ${category})`), false, "No: the save stops");
    assert.equal(p.run("asked.length"), 1);
    assert.equal(p.run("asked[0].confirmLabel"), "Save anyway");
    assert.match(p.run("asked[0].message"), /^Meera only owes ₹1,000\. Save anyway\?$/);
    p.run(`answer(true)`);
    assert.equal(await p.raw(`confirmRepayment(${body}, ${category})`), true, "Yes: the save goes on");
    p.run(`asked = []`);
    assert.equal(await p.raw(`confirmRepayment({ amount: 800, borrowerId: 4 }, ${category})`), true, "within what is owed: no question at all");
    assert.equal(p.run("asked.length"), 0);
});
