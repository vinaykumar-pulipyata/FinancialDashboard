const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage } = require("./harness");

const page = () => createPage().load("panels/glance-calc.js");

test("the Ledger bar: how much of the bills is set aside, the Buffer left out", () => {
    const p = page();
    const bucket = (balance, pay, funded, buffer = false) => `{ buffer: ${buffer}, balance: ${balance}, paymentAmount: ${pay}, funded: ${funded} }`;
    const mixed = p.run(`ledgerGlance({ buckets: [${bucket(500, null, false, true)}, ${bucket(1000, 1000, true)}, ${bucket(300, 1000, false)}, ${bucket(2500, 2000, true)}] })`);
    assert.equal(mixed.ratio, (1000 + 300 + 2000) / 4000, "a bucket holding more than its bill counts only the bill");
    assert.equal(mixed.state, "close");
    assert.equal(mixed.text, "2 of 3 bills fully funded · ₹700.00 still to set aside");
    const all = p.run(`ledgerGlance({ buckets: [${bucket(1000, 1000, true)}] })`);
    assert.deepEqual([all.ratio, all.state, all.text], [1, "good", "All 1 bill is fully funded"]);
    assert.equal(p.run(`ledgerGlance({ buckets: [${bucket(0, 1000, false)}, ${bucket(0, 1000, false)}] })`).state, "short");
    assert.equal(p.run(`ledgerGlance({ buckets: [${bucket(500, null, false, true)}] })`), null, "only a Buffer: nothing to measure");
});

test("a portfolio bar: the part of today's value that was put in, or the part of the money left in a loss", () => {
    const p = page();
    const up = p.run(`portfolioGlance({ investedAmount: 280000, currentValue: 320000, gain: 40000, gainPercent: 14.2857 })`);
    assert.deepEqual([up.ratio, up.state, up.text], [280000 / 320000, "good", "88% of today's value is what you put in; the rest is gain"]);
    const down = p.run(`portfolioGlance({ investedAmount: 100000, currentValue: 90000, gain: -10000, gainPercent: -10 })`);
    assert.deepEqual([down.ratio, down.state, down.text], [0.9, "short", "90% of what you put in is left"]);
    assert.equal(p.run(`portfolioGlance({ investedAmount: 0, currentValue: 0, gain: 0, gainPercent: 0 })`), null);
    assert.equal(p.run(`portfolioGlance({ investedAmount: 5000, currentValue: 5000, gain: 0, gainPercent: 0 }).text`), "Worth exactly what was put in");
});
