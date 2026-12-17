/* The login page. It is the first thing the page shows once it knows whether a password exists (app.js asks /api/auth/status, which is
   open to everyone): "Sign in" when one does, "Create a password" on the very first run. Nothing of the dashboard is loaded or shown
   until this resolves. The password is kept as the tab's login (util.js), so a refresh of this tab does not ask again and a new tab does.
   The theme is the one this browser used last: theme.js has already put it on the page before anything is drawn. */

import { $, api, clearLogin, removeSkeleton, setLogin, withLogin } from "../core/util.js";
import { svgIcon } from "../core/icons.js";
import { rememberUnlocked } from "./password.js";

const MIN_LENGTH = 8;
let creating = false;       // the very first run: a new password, typed twice
let finished = null;        // resolves when the page lets the dashboard through
let shown = false;          // the password is in the clear

function paintEye() {
    $("loginEye").replaceChildren(svgIcon(shown ? "eye-off" : "eye", { size: 18 }));
    $("loginEye").setAttribute("aria-pressed", String(shown));
    $("loginEye").setAttribute("aria-label", shown ? "Hide the password" : "Show the password");
    for (const id of ["loginPassword", "loginRepeat"]) $(id).type = shown ? "text" : "password";
}

function paint() {
    $("loginSub").textContent = creating
        ? "Welcome. Choose a password to protect your dashboard. It stays on this computer."
        : "Welcome back. Enter your password to open your dashboard.";
    $("loginPasswordLabel").textContent = creating ? "New password (at least 8 characters)" : "Password";
    $("loginPassword").autocomplete = creating ? "new-password" : "current-password";
    $("loginRepeatField").classList.toggle("hidden", !creating);
    $("loginSubmit").textContent = creating ? "Create password" : "Sign in";
    $("loginHint").classList.toggle("hidden", creating);
    for (const id of ["loginPassword", "loginRepeat"]) $(id).value = "";
    $("loginError").textContent = "";
    shown = false;
    paintEye();
}

function fail(message) {
    $("loginError").textContent = message;
    const card = $("loginForm");
    card.classList.remove("shake");
    void card.offsetWidth;   // lets the shake start again on a second wrong password
    card.classList.add("shake");
    $("loginPassword").focus();
    $("loginPassword").select();
}

function letThrough() {
    $("loginPage").classList.add("hidden");
    for (const id of ["loginPassword", "loginRepeat"]) $(id).value = "";
    rememberUnlocked(true);   // they have just typed it: the screen lock does not ask again straight away
    if (finished) finished();
}

/* Asks the server whether the login typed is right: /api/auth/status answers 401 for a wrong one and says signedIn for a right one. */
async function passwordIsRight(password) {
    setLogin(password);
    const res = await fetch("/api/auth/status", { cache: "no-store", headers: withLogin({ "X-Requested-With": "FinancialDashboard" }) });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.signedIn) return;
    clearLogin();
    throw new Error((data && data.error) || "That password is not right");
}

async function submit(event) {
    event.preventDefault();
    const password = $("loginPassword").value;
    $("loginError").textContent = "";
    if (creating) {
        if (password.length < MIN_LENGTH) return fail("Use at least " + MIN_LENGTH + " characters.");
        if (password !== $("loginRepeat").value) return fail("The two passwords do not match.");
    } else if (!password) {
        return fail("Type your password.");
    }
    $("loginSubmit").disabled = true;
    try {
        if (creating) {
            await api("/api/auth/password", { method: "POST", body: { password } });
            setLogin(password);
        } else {
            await passwordIsRight(password);
        }
        letThrough();
    } catch (e) {
        fail(e.message);
    } finally {
        $("loginSubmit").disabled = false;
    }
}

/* Shows the login page and resolves once the person is through. kind: "create" on the first run, otherwise "signin". */
export function askForLogin(kind) {
    creating = kind === "create";
    paint();
    removeSkeleton();
    $("loginPage").classList.remove("hidden");
    $("loginPassword").focus();
    return new Promise(resolve => { finished = resolve; });
}

export function initLogin() {
    $("loginForm").addEventListener("submit", submit);
    $("loginEye").addEventListener("click", () => { shown = !shown; paintEye(); $("loginPassword").focus(); });
}
