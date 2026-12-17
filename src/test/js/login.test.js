/* The login page (panels/login.html, js/panels/login.js) and the tab's login (core/util.js). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

/* A page with the real util.js, password.js and login.js and a fetch that answers from `answers` (path -> { status, body }). */
function page(answers = {}) {
    const p = createPage();
    p.load("core/constants.js", "core/icons.js", "core/util.js", "panels/password.js", "panels/login.js");
    p.run(`var requests = [], reloaded = 0, answers = ${JSON.stringify(answers)};
        location.reload = () => { reloaded++; };
        fetch = (path, options) => { requests.push({ path, method: (options && options.method) || "GET", headers: (options && options.headers) || {}, body: options && options.body });
            const a = answers[path] || { status: 200, body: {} };
            return Promise.resolve({ ok: a.status >= 200 && a.status < 300, status: a.status, json: () => Promise.resolve(a.body) }); };
        var done = false;`);
    p.node("loginPage").classList.add("hidden");   // the page starts with the login hidden
    p.run("initLogin()");
    return p;
}
const shown = p => !p.node("loginPage").classList.contains("hidden");
const type = (p, id, value) => { p.node(id).value = value; };
const submit = async p => { p.run("submit({ preventDefault() {} })"); await flush(); await flush(); };

test("the tab's login is the user name admin and the password in Basic form, sent as UTF-8, kept for this tab and forgotten on request", () => {
    const p = page();
    assert.equal(p.run("loginHeader()"), "");
    assert.deepEqual(p.run("withLogin({ A: 1 })"), { A: 1 }, "no login, nothing added");
    p.run(`setLogin("pässword 1")`);
    const expected = "Basic " + Buffer.from("admin:pässword 1", "utf8").toString("base64");
    assert.equal(p.run("loginHeader()"), expected);
    assert.equal(p.stored("login"), expected, "kept in the tab's storage, so a refresh does not ask again");
    assert.deepEqual(p.run("withLogin({ A: 1 })"), { A: 1, Authorization: expected });
    p.run("clearLogin()");
    assert.equal(p.run("loginHeader()"), "");
    assert.equal(p.stored("login"), null);
});

test("api() sends the login; a 401 while a login is held drops it and starts the page again, and a 401 with none does not", async () => {
    const p = page({ "/api/accounts": { status: 401, body: { error: "Sign in with your password" } } });
    p.run(`setLogin("secret-one")`);
    await assert.rejects(p.raw("api('/api/accounts')"), /Sign in with your password/);
    assert.ok(p.run("requests[0].headers.Authorization").startsWith("Basic "));
    assert.equal(p.run("requests[0].headers['X-Requested-With']"), "FinancialDashboard");
    assert.equal(p.run("reloaded"), 1, "the login was refused: back to the login page");
    assert.equal(p.run("loginHeader()"), "");
    await assert.rejects(p.raw("api('/api/accounts')"));
    assert.equal(p.run("reloaded"), 1, "no login to drop: no second reload");
    assert.equal(p.run("'Authorization' in requests[1].headers"), false);
});

test("the login page shows itself, hides the loading skeleton and waits", () => {
    const p = page();
    assert.equal(shown(p), false);
    p.run(`askForLogin("signin").then(() => { done = true; })`);
    assert.equal(shown(p), true);
    assert.equal(p.node("loginSubmit").textContent, "Sign in");
    assert.equal(p.node("loginRepeatField").classList.contains("hidden"), true, "one field to sign in");
    assert.equal(p.node("loginHint").classList.contains("hidden"), false, "the forgot-it hint");
    assert.equal(p.run("done"), false);
});

test("a wrong password shows the server's words, forgets the login and keeps the page; a right one lets the dashboard through", async () => {
    const p = page({ "/api/auth/status": { status: 401, body: { error: "That password is not right" } } });
    p.run(`askForLogin("signin").then(() => { done = true; })`);
    type(p, "loginPassword", "nope");
    await submit(p);
    assert.equal(p.node("loginError").textContent, "That password is not right");
    assert.equal(p.run("loginHeader()"), "", "a refused password is not kept");
    assert.equal(shown(p), true);
    assert.equal(p.run("done"), false);
    assert.equal(p.node("loginSubmit").disabled, false, "it can be tried again");

    p.run(`answers["/api/auth/status"] = { status: 200, body: { passwordSet: true, username: "admin", signedIn: true } }`);
    type(p, "loginPassword", "right-one-1");
    await submit(p);
    assert.equal(shown(p), false);
    assert.equal(p.run("done"), true);
    assert.equal(p.run("loginHeader()"), "Basic " + Buffer.from("admin:right-one-1").toString("base64"));
    assert.equal(p.run("wasUnlocked()"), true, "they have just typed it: the screen lock does not ask again");
    assert.equal(p.node("loginPassword").value, "", "the typed password is not left in the field");
});

test("an empty password and a lock-out are answered in words", async () => {
    const p = page({ "/api/auth/status": { status: 429, body: { error: "Too many wrong passwords. Try again in 30 seconds" } } });
    p.run(`askForLogin("signin")`);
    await submit(p);
    assert.equal(p.node("loginError").textContent, "Type your password.");
    assert.equal(p.run("requests.length"), 0, "nothing is sent for an empty password");
    type(p, "loginPassword", "whatever-1");
    await submit(p);
    assert.match(p.node("loginError").textContent, /Too many wrong passwords/);
    assert.equal(p.run("loginHeader()"), "");
});

test("the very first run asks for a new password twice, refuses a short or mismatched one, saves it and signs the tab in", async () => {
    const p = page();
    p.run(`askForLogin("create").then(() => { done = true; })`);
    assert.equal(p.node("loginSubmit").textContent, "Create password");
    assert.equal(p.node("loginRepeatField").classList.contains("hidden"), false);
    assert.equal(p.node("loginHint").classList.contains("hidden"), true);
    type(p, "loginPassword", "short");
    type(p, "loginRepeat", "short");
    await submit(p);
    assert.equal(p.node("loginError").textContent, "Use at least 8 characters.");
    type(p, "loginPassword", "long-enough-1");
    type(p, "loginRepeat", "long-enough-2");
    await submit(p);
    assert.equal(p.node("loginError").textContent, "The two passwords do not match.");
    assert.equal(p.run("requests.length"), 0);
    type(p, "loginRepeat", "long-enough-1");
    await submit(p);
    assert.equal(p.run("requests.length"), 1);
    assert.equal(p.run("requests[0].path"), "/api/auth/password");
    assert.equal(p.run("requests[0].method"), "POST");
    assert.deepEqual(JSON.parse(p.run("requests[0].body")), { password: "long-enough-1" });
    assert.equal(p.run("done"), true);
    assert.equal(p.run("loginHeader()"), "Basic " + Buffer.from("admin:long-enough-1").toString("base64"));
});

test("the eye shows and hides the typed password, and says which it will do", () => {
    const p = page();
    p.run(`askForLogin("signin")`);
    assert.equal(p.node("loginPassword").type, "password");
    assert.equal(p.node("loginEye").attrs["aria-label"], "Show the password");
    p.node("loginEye").fire("click");
    assert.equal(p.node("loginPassword").type, "text");
    assert.equal(p.node("loginEye").attrs["aria-label"], "Hide the password");
    assert.equal(p.node("loginEye").attrs["aria-pressed"], "true");
    p.node("loginEye").fire("click");
    assert.equal(p.node("loginPassword").type, "password");
});

test("the page is wired: its markup, its styles use only theme tokens, and app.js asks for it before loading anything", () => {
    const html = fs.readFileSync(path.join(STATIC, "panels/login.html"), "utf8");
    for (const id of ["loginPage", "loginForm", "loginPassword", "loginRepeat", "loginEye", "loginError", "loginSubmit", "loginHint"]) assert.match(html, new RegExp(`id="${id}"`), id);
    assert.match(html, /<label for="loginPassword"/);
    assert.match(html, /id="loginError" role="alert"/, "an error is announced");
    const shell = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    assert.match(shell, /data-include="panels\/login\.html"/);
    assert.match(shell, /href="css\/login\.css"/);
    assert.ok(shell.indexOf('data-include="panels/login.html"') < shell.indexOf('id="dashboardContainer"'), "the login page is outside the dashboard, which stays hidden");
    const css = fs.readFileSync(path.join(STATIC, "css/login.css"), "utf8");
    assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, "no colour of its own: Snow, Night and Fire each give it theirs");
    const app = fs.readFileSync(path.join(STATIC, "js/app.js"), "utf8");
    const start = app.indexOf("async function loadDashboard()");
    assert.ok(app.indexOf('askForLogin("signin")', start) > 0 && app.indexOf('askForLogin("signin")', start) < app.indexOf("await loadAllData()", start), "the login comes before any data is fetched");
    assert.match(app, /if \(!auth\.passwordSet\) await askForLogin\("create"\)/);
});

test("the Sign in button is smaller than the field and in the middle, with the venom: black liquid, drips, a glow in each theme's colour, and all its motion for people who allow motion", () => {
    const css = fs.readFileSync(path.join(STATIC, "css/login.css"), "utf8");
    const button = css.match(/#loginSubmit \{[^}]*\}/)[0];
    assert.match(button, /justify-self: center/, "in the middle, not the width of the card");
    assert.match(button, /height: 40px/, "smaller than the 48px field");
    assert.doesNotMatch(button, /width: 100%/);
    assert.match(css, /#loginSubmit::before \{[^}]*radial-gradient[^}]*clip-path: inset\(0 round 999px\)|#loginSubmit::before \{[^}]*clip-path: inset\(0 round 999px\)[^}]*radial-gradient/, "the liquid, clipped to the pill");
    assert.doesNotMatch(css, /#loginSubmit::before[^{]*\{[^}]*transform/, "the clipped liquid never moves as a whole (it would carry its clip out of the button): its picture slides instead");
    assert.match(css, /#loginSubmit::after \{[^}]*bottom: -\d+px/, "the drips hang from the lower edge");
    for (const theme of ["dark", "color"]) assert.match(css, new RegExp(`data-theme="${theme}"\\] \#loginSubmit \\{[^}]*--venom-glow`), theme + " glow");
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/, "");
    assert.doesNotMatch(outside, /animation:|@keyframes|transition:/, "no motion outside the reduced-motion guard");
    assert.match(css, /@keyframes venom-wobble/);
    assert.match(css, /@keyframes venom-drip/);
});

test("the venom liquid is the theme's solid accent, so the white text on the filled button is readable in every theme", () => {
    const css = fs.readFileSync(path.join(STATIC, "css/login.css"), "utf8");
    const liquid = css.match(/#loginSubmit::before \{[^}]*\}/)[0];
    assert.match(liquid, /var\(--color-accent-fill\)/);
    assert.doesNotMatch(liquid, /--venom-glow/, "the bright glow colour is only for the edge and the shadow");
});
