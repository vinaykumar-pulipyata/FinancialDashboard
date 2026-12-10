/* Toasts: short messages that need no answer (a saved note, a failed save). One region at the bottom right, announced to screen readers
   (a status for news, an alert for errors). Anything that needs a decision is a dialog (dialog.js), never a toast.
   An error stays until it is closed (so a failed operation cannot be missed); other messages go after a time that grows with their length
   and stop while the pointer or the keyboard is on them. The same message shown again is counted, not repeated. Text only: a message may
   hold a name or an amount, so it is set as text and never read as markup. */

import { el } from "./util.js";
import { svgIcon } from "./icons.js";

export const TOAST_MIN_MS = 5000;     // the least a message stays
export const TOAST_MAX_MS = 12000;    // the most, however long it is
export const TOAST_PER_CHAR_MS = 45;  // reading time added per character
export const TOAST_MAX_TIMED = 3;     // timed messages on screen at once (errors are not counted: they stay)

const TOAST_ICONS = { info: "info", success: "check-circle", error: "alert-circle" };
const timedToasts = [];

function toastRegion() {
    let region = document.getElementById("toastRegion");
    if (!region) {
        region = el("div", { id: "toastRegion", className: "toast-region" });
        region.setAttribute("aria-live", "polite");
        region.setAttribute("aria-relevant", "additions");
        const lock = document.getElementById("lockOverlay");
        if (lock && !lock.classList.contains("hidden")) region.inert = true;   // made while the screen is locked: nothing under the lock may be read
        document.body.append(region);
    }
    return region;
}

/* How long a message stays when it is not an error: five seconds, more for a longer text, never more than twelve. */
export function toastDuration(message) {
    return Math.min(TOAST_MAX_MS, Math.max(TOAST_MIN_MS, TOAST_PER_CHAR_MS * String(message).length));
}

export function dismissToast(node) {
    if (node.dismissTimer) clearTimeout(node.dismissTimer);
    const at = timedToasts.indexOf(node);
    if (at >= 0) timedToasts.splice(at, 1);
    node.remove();
}

/* Shows a message. options: kind ("info", "success" or "error"), sticky (stays until closed), duration (ms), action ({ label, run }). */
export function toast(message, { kind = "info", sticky = kind === "error", duration = null, action = null } = {}) {
    const region = toastRegion();
    const text = String(message ?? "");
    const same = [...region.children].find(t => t.toastKind === kind && t.toastText === text);
    if (same) {   // the same message again: count it and keep it on screen
        same.toastCount = (same.toastCount || 1) + 1;
        same.countBadge.textContent = `×${same.toastCount}`;
        same.countBadge.hidden = false;
        armToast(same);
        return same;
    }
    const node = el("div", { className: `toast toast-${kind}` });
    node.toastKind = kind;
    node.toastText = text;
    node.toastSticky = sticky;
    node.toastMs = duration ?? toastDuration(text);
    node.setAttribute("role", kind === "error" ? "alert" : "status");
    node.countBadge = el("span", { className: "toast-count", textContent: "", hidden: true });
    const close = el("button", { className: "toast-close", type: "button" }, svgIcon("x", { size: 16 }));
    close.setAttribute("aria-label", "Dismiss message");
    close.addEventListener("click", () => dismissToast(node));
    node.append(el("span", { className: "toast-icon" }, svgIcon(TOAST_ICONS[kind] || "info", { size: 20 })),
        el("span", { className: "toast-text", textContent: text }), node.countBadge);
    if (action && action.label) {
        const button = el("button", { className: "btn btn-ghost btn-sm toast-action", type: "button", textContent: action.label });
        button.addEventListener("click", () => { dismissToast(node); if (action.run) action.run(); });
        node.append(button);
    }
    node.append(close);
    node.addEventListener("mouseenter", () => { if (node.dismissTimer) clearTimeout(node.dismissTimer); });
    node.addEventListener("mouseleave", () => armToast(node));
    node.addEventListener("focusin", () => { if (node.dismissTimer) clearTimeout(node.dismissTimer); });
    node.addEventListener("focusout", () => armToast(node));
    region.append(node);
    if (!sticky) {
        timedToasts.push(node);
        while (timedToasts.length > TOAST_MAX_TIMED) dismissToast(timedToasts[0]);
    }
    armToast(node);
    return node;
}

/* An error from a failed operation: it stays on screen until it is closed. */
export function toastError(message, options = {}) {
    return toast(message, { ...options, kind: "error", sticky: options.sticky ?? true });
}

function armToast(node) {
    if (node.dismissTimer) clearTimeout(node.dismissTimer);
    node.dismissTimer = null;
    if (!node.toastSticky) node.dismissTimer = setTimeout(() => dismissToast(node), node.toastMs);
}
