/* Dialogs. Every popup of the dashboard is a ".modal-overlay" element that its panel shows and hides by taking ".hidden" off and putting it
   back. initDialogs() watches those elements, so each popup gets, whoever opens it, the same behaviour:
     - it is a dialog for assistive technology (role, aria-modal, a name from its heading);
     - focus goes in (to what the panel focused, else to the first field) and Tab and Shift+Tab stay inside;
     - the page behind it cannot be reached with the keyboard or a screen reader (it is made inert);
     - Escape closes it the same way its own close button does (never the screen lock, and never a popup whose close button is hidden, such
       as the first-run password), and closing puts focus back on what opened it;
     - dialogs can be opened on top of each other: only the top one answers, and the screen lock is always the top one, so nothing under it
       can be reached while it is up.
   confirmDialog and promptDialog (below) replace the browser's own confirm() and prompt() with a dialog of this kind. */

import { clientLog } from "./client-log.js";
import { focusableIn, focusFirst, restoreFocus, trapTab } from "./focus.js";
import { $ } from "./util.js";
import { holdConfirmed } from "./hold-to-delete.js";

const dialogStack = [];            // { overlay, opener }, in the order they opened; the screen lock is always last
const inertedByDialogs = new Set();   // parts of the page this file made inert, so only those are released again
let dialogKeysBound = false;
const focusHistory = [];           // the last few things that had focus, newest last: a panel moves focus into its popup before this file hears the popup opened

const isLockOverlay = overlay => overlay.classList.contains("lock-screen");
const isOverlayOpen = overlay => !overlay.classList.contains("hidden");
const modalOf = overlay => overlay.querySelector(".modal") || overlay;
const topDialog = () => (dialogStack.length ? dialogStack[dialogStack.length - 1] : null);

/* The popups now open, oldest first (the last one is the one that answers the keyboard). */
function openDialogs() {
    return dialogStack.map(record => record.overlay);
}

/* Role, modal flag and a name from the heading, set once. */
function describeDialog(overlay) {
    const modal = overlay.querySelector(".modal");
    if (!modal) return;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    const heading = modal.querySelector("h2");
    if (heading) {
        if (!heading.id) heading.id = `${overlay.id || "dialog"}Heading`;
        modal.setAttribute("aria-labelledby", heading.id);
    }
}

/* Makes everything on the page except the top dialog inert, the toasts included when the screen lock is up (a message may hold an amount or a
   name, and nothing under the lock may be read or reached); with no dialog open, releases what it made inert. */
function applyInert() {
    inertedByDialogs.forEach(part => { part.inert = false; });
    inertedByDialogs.clear();
    const top = topDialog();
    if (!top) return;
    for (const part of [...document.body.children]) {
        const toastsStayUsable = part.id === "toastRegion" && !isLockOverlay(top.overlay);
        if (part === top.overlay || part.contains(top.overlay) || toastsStayUsable || /^(SCRIPT|STYLE|LINK)$/.test(part.tagName)) continue;
        if (!part.inert) {
            part.inert = true;
            inertedByDialogs.add(part);
        }
    }
}

function pushDialog(record) {
    const lockAt = dialogStack.findIndex(r => isLockOverlay(r.overlay));
    if (lockAt >= 0 && !isLockOverlay(record.overlay)) dialogStack.splice(lockAt, 0, record);   // nothing opens above the screen lock
    else dialogStack.push(record);
}

/* The first field of a dialog (not its close button), else the first thing that can take focus. */
function firstStop(modal) {
    const body = modal.querySelector(".modal-body");
    return (body && focusableIn(body)[0]) || focusableIn(modal)[0] || null;
}

function noteFocus(event) {
    const target = event.target;
    if (!target || target === document || (target.nodeType && target.nodeType !== 1)) return;
    focusHistory.push(target);
    if (focusHistory.length > 10) focusHistory.shift();
}

/* What opened the popup: the last thing that had focus outside it. (Reading document.activeElement is too late: the panel has usually
   focused its own first field by the time the popup is seen to be open.) */
function openerFor(overlay) {
    for (let i = focusHistory.length - 1; i >= 0; i--) {
        const node = focusHistory[i];
        if (!overlay.contains(node) && node !== document.body && node.isConnected !== false) return node;
    }
    const active = document.activeElement;
    return active && active !== document.body && !overlay.contains(active) ? active : null;
}

function dialogOpened(overlay) {
    const opener = openerFor(overlay);
    pushDialog({ overlay, opener });
    applyInert();
    if (!overlay.contains(document.activeElement)) focusFirst(modalOf(overlay), firstStop(modalOf(overlay)));   // the panel's own focus() wins when it gave one
}

function dialogClosed(overlay) {
    const at = dialogStack.findIndex(r => r.overlay === overlay);
    if (at < 0) return;
    const [record] = dialogStack.splice(at, 1);
    const wasTop = at === dialogStack.length;
    applyInert();
    if (!wasTop) return;
    if (restoreFocus(record.opener)) return;
    const top = topDialog();
    if (top) focusFirst(modalOf(top.overlay), firstStop(modalOf(top.overlay)));
}

/* Brings the dialog stack in line with a popup's state. Safe to call at any time: it only acts when the popup's state changed. */
function syncDialog(overlay) {
    const known = dialogStack.some(r => r.overlay === overlay);
    if (isOverlayOpen(overlay) && !known) dialogOpened(overlay);
    else if (!isOverlayOpen(overlay) && known) dialogClosed(overlay);
}

/* The close button a visible popup shows, if any. Escape presses it, so the popup's own close code runs. */
function closeControlOf(overlay) {
    return [...overlay.querySelectorAll(".modal-close")].find(button => !button.classList.contains("hidden") && !button.disabled) || null;
}

function onDialogKey(event) {
    const top = topDialog();
    if (!top) return;
    if (event.key === "Tab") {
        trapTab(event, modalOf(top.overlay));
        return;
    }
    if (event.key === "Escape" && !event.defaultPrevented && !isLockOverlay(top.overlay)) {
        const close = closeControlOf(top.overlay);
        if (close) {
            event.preventDefault();
            close.click();
        }
    }
}

/* Start-up: every popup on the page gets the behaviour above. */
export function initDialogs() {
    for (const overlay of document.querySelectorAll(".modal-overlay")) {
        describeDialog(overlay);
        if (typeof MutationObserver === "function") new MutationObserver(() => syncDialog(overlay)).observe(overlay, { attributes: true, attributeFilter: ["class"] });
        syncDialog(overlay);
    }
    if (!dialogKeysBound) {
        dialogKeysBound = true;
        document.addEventListener("keydown", onDialogKey);
        document.addEventListener("focusin", noteFocus);
    }
}

/* ---------- "are you sure" and "type a value": the dialog that replaces confirm() and prompt() ---------- */

let askChain = Promise.resolve();   // one question at a time: a second asked while the first is open waits its turn

function askOnce({ title = "Please confirm", message = "", confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false, input = null }) {
    const overlay = $("confirmOverlay");
    if (!overlay) {
        clientLog("ERROR", "dialog.ask-missing");   // no dialog to ask with: the answer is "no", so nothing is done by accident
        return Promise.resolve(input ? null : false);
    }
    return new Promise(resolve => {
        const ok = $("confirmOk"), cancel = $("confirmCancel"), close = $("confirmClose"), box = $("confirmInput");
        $("confirmTitle").textContent = title;
        $("confirmMessage").textContent = message;
        $("confirmMessage").classList.toggle("hidden", !message);
        ok.textContent = confirmLabel;
        cancel.textContent = cancelLabel;
        ok.classList.toggle("btn-danger", danger);
        ok.classList.toggle("btn-primary", !danger);
        $("confirmInputField").classList.toggle("hidden", !input);
        if (input) {
            $("confirmInputLabel").textContent = input.label || "";
            box.value = input.value ?? "";
        }
        let settled = false;
        const finish = answer => {
            if (settled) return;
            settled = true;
            ok.removeEventListener("click", onOk);
            cancel.removeEventListener("click", onCancel);
            close.removeEventListener("click", onCancel);
            box.removeEventListener("keydown", onEnter);
            overlay.classList.add("hidden");
            syncDialog(overlay);
            resolve(answer);
        };
        const onOk = () => finish(input ? box.value : true);
        const onCancel = () => finish(input ? null : false);   // Escape, the X and Cancel all say no
        const onEnter = event => { if (event.key === "Enter") { event.preventDefault(); onOk(); } };
        ok.addEventListener("click", onOk);
        cancel.addEventListener("click", onCancel);
        close.addEventListener("click", onCancel);
        box.addEventListener("keydown", onEnter);
        overlay.classList.remove("hidden");
        syncDialog(overlay);
        // the safe button has the focus first: Cancel for something that cannot be undone, the field for a question, else the main button
        const first = input ? box : danger ? cancel : ok;
        first.focus();
        if (input) box.select();
    });
}

function askInTurn(options) {
    const answer = askChain.then(() => askOnce(options));
    askChain = answer.catch(() => {});   // a failed question must not block the next one
    return answer;
}

/* Asks yes or no. Resolves true only when the main button is pressed; Escape, the X, Cancel and any failure resolve false.
   options: message, title, confirmLabel, cancelLabel, danger (true for something that cannot be undone: it gets a red button and Cancel has the focus). */
export function confirmDialog(options) {
    if (options && options.danger && holdConfirmed()) return Promise.resolve(true);   // the delete was just held for 1.5 seconds: that was the confirmation
    return askInTurn(options);
}

/* Asks for a line of text. Resolves with what was typed (possibly ""), or null when it was cancelled.
   options: message, title, label (over the field), value (what the field starts with), confirmLabel. */
export function promptDialog({ label = "", value = "", ...options }) {
    return askInTurn({ confirmLabel: "OK", ...options, input: { label, value } });
}
