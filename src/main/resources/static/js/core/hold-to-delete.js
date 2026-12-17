/* Hold to delete: every Delete button (the Delete or Remove button of a dialog, the bin on a row, "Delete folder", a category's Delete) only
   acts after it has been pressed and HELD for 1.5 seconds. A plain click does nothing but remind the person how it works. While it is held
   the button fills with the theme's red (and its label turns from red to white); letting go, moving off the button or tabbing away stops it
   and it empties again. When the time is up the button's own action runs exactly as a click would have run it, and because the holding
   was the confirmation, the "Are you sure?" question that action would have asked is not asked a second time (confirmDialog asks
   holdConfirmed()). It works with a mouse, a finger (a long press) and the keyboard (hold Enter or Space).
   Which buttons: the selector below; a new Delete button is one with the class btn-delete, reminder-delete or rates-delete, or the
   attribute data-hold-delete. */
import { toast } from "./toast.js";

const HOLD_SELECTOR = ".btn-delete, .reminder-delete, .rates-delete, [data-hold-delete]";
const HOLD_MS = 1500;          // how long it has to be held
const CONFIRMED_MS = 1500;     // how long after a finished hold its confirmation question is still answered "yes" for
const HINT_EVERY_MS = 3500;

let confirmedAt = -Infinity;

/* Whether a delete was just confirmed by holding: true once, so the question that follows it is skipped. */
export function holdConfirmed() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - confirmedAt > CONFIRMED_MS) return false;
    confirmedAt = -Infinity;
    return true;
}

export function initHoldToDelete() {
    if (typeof document === "undefined") return;
    let hold = null;       // { button, start, frame } while a button is being held
    let lastHint = -Infinity;

    const find = target => (target && target.closest ? target.closest(HOLD_SELECTOR) : null);
    const usable = button => Boolean(button) && !button.disabled && button.getAttribute("aria-busy") !== "true" && button.getAttribute("aria-disabled") !== "true";

    function paint(button, progress) {
        button.style.setProperty("--hold", progress.toFixed(3));
        button.classList.toggle("holding", progress > 0);
    }

    function stop() {
        if (!hold) return;
        cancelAnimationFrame(hold.frame);
        const { button } = hold;
        hold = null;
        paint(button, 0);
    }

    function finish() {
        const { button } = hold;
        stop();
        confirmedAt = performance.now();
        button.holdPass = true;   // lets this one click through the guard below
        try { button.click(); } finally { button.holdPass = false; }
    }

    function step(now) {
        if (!hold) return;
        if (!hold.button.isConnected) { stop(); return; }   // the list was redrawn under it
        const progress = Math.min(1, (now - hold.start) / HOLD_MS);
        paint(hold.button, progress);
        if (progress >= 1) finish(); else hold.frame = requestAnimationFrame(step);
    }

    function begin(button) {
        if (hold || !usable(button)) return;
        hold = { button, start: performance.now(), frame: 0 };
        hold.frame = requestAnimationFrame(step);
    }

    /* A button that has not been seen yet is told how it works, for screen readers. */
    function describe(button) {
        if (!button || button.hasAttribute("data-hold-ready")) return;
        button.setAttribute("data-hold-ready", "");
        button.setAttribute("aria-description", "Press and hold for 1.5 seconds to delete");
    }

    // a plain click does nothing (the held one is let through by finish())
    document.addEventListener("click", e => {
        const button = find(e.target);
        if (!button || button.holdPass) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const now = performance.now();
        if (usable(button) && now - lastHint > HINT_EVERY_MS) { lastHint = now; toast("Press and hold the button for 1.5 seconds to delete."); }
    }, true);

    document.addEventListener("pointerdown", e => {
        if (e.button !== undefined && e.button !== 0) return;
        const button = find(e.target);
        describe(button);
        if (button) begin(button);
    }, { passive: true });
    for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, stop, { passive: true });
    document.addEventListener("pointerout", e => { if (hold && !hold.button.contains(e.relatedTarget)) stop(); }, { passive: true });
    document.addEventListener("contextmenu", e => { if (find(e.target)) e.preventDefault(); });   // a long press on a touch screen must not open the menu

    document.addEventListener("keydown", e => {
        if ((e.key !== "Enter" && e.key !== " ") || e.repeat) return;
        const button = find(e.target);
        if (!button) return;
        e.preventDefault();   // the key would click it at once
        begin(button);
    });
    document.addEventListener("keyup", e => { if ((e.key === "Enter" || e.key === " ") && hold) stop(); });
    document.addEventListener("focusin", e => describe(find(e.target)));
    document.addEventListener("focusout", stop);
    document.addEventListener("visibilitychange", stop);
}
