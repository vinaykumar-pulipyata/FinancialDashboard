/* The Venom symbiote buttons (css/venom.css): the little the stylesheet cannot do by itself.
   Reaching: while the cursor is near a button (but not on it) the button's tendril grows out towards it, longer the closer it comes, and it
   goes back in when the cursor moves away or lands on the button. This script works out the direction and the length (core/venom-calc.js)
   and hands them to the stylesheet as --ang and --k, once a frame.
   Touching: the reflection on the surface follows the cursor over the button (--vx, --vy), and a press (or Enter or Space on a focused
   button) starts the ripple from where it was pressed (--rx, --ry and the classes venom-pulse and venom-awake, which go again by themselves).
   It never stops an event, never waits for an animation and ignores a disabled or working button, so a click or a form submit goes through
   exactly as before. Nothing runs for a person who asked for reduced motion, and a finger has nothing to reach for.
   Which buttons: the selector below, the same one as in the stylesheet; data-venom="off" on a button leaves it alone. */
import { wantsLessMotion } from "./util.js";
import { tendril } from "./venom-calc.js";

const SELECTOR = ".modal .btn-primary, .login-submit, .btn-venom";
const OFF = '[data-venom="off"]';
const PULSE_MS = 720, AWAKE_MS = 1200;

const percent = n => (Math.min(1, Math.max(0, n)) * 100).toFixed(1) + "%";
const usable = button => !button.matches(OFF) && !button.disabled && button.getAttribute("aria-busy") !== "true";

export function initVenom() {
    if (typeof document === "undefined" || wantsLessMotion()) return;
    let frame = 0, cursor = null;   // the latest pointer position waiting for the next frame

    /* Every button on the page that could reach: the ones that are not on show (a closed dialog) have no size and are skipped. */
    const buttons = () => [...document.querySelectorAll(SELECTOR)].filter(button => usable(button));

    function reach() {
        frame = 0;
        const at = cursor;
        for (const button of buttons()) {
            const box = button.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const { k, angle } = at ? tendril(box, at.x, at.y) : { k: 0, angle: 0 };
            if (k > 0) {
                button.style.setProperty("--ang", angle.toFixed(1) + "deg");
                button.style.setProperty("--k", k.toFixed(3));
                button.classList.add("venom-reaching");
            } else {
                button.style.setProperty("--k", "0");
                button.classList.remove("venom-reaching");
            }
            // the reflection follows the cursor while it is over the button
            if (at && at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom) {
                button.style.setProperty("--vx", percent((at.x - box.left) / box.width));
                button.style.setProperty("--vy", percent((at.y - box.top) / box.height));
            }
        }
    }

    const soon = () => { if (!frame) frame = requestAnimationFrame(reach); };

    document.addEventListener("pointermove", e => {
        if (e.pointerType === "touch") return;   // a finger has nothing to reach for
        cursor = { x: e.clientX, y: e.clientY };
        soon();
    }, { passive: true });

    document.addEventListener("pointerleave", () => { cursor = null; soon(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { cursor = null; soon(); }, { passive: true });

    function awaken(button, fx, fy) {
        button.style.setProperty("--rx", percent(fx));
        button.style.setProperty("--ry", percent(fy));
        button.classList.remove("venom-pulse");
        void button.offsetWidth;   // lets the ripple start again on a second press
        button.classList.add("venom-pulse", "venom-awake");
        clearTimeout(button.venomTimer);
        button.venomTimer = setTimeout(() => button.classList.remove("venom-awake"), AWAKE_MS);
        setTimeout(() => button.classList.remove("venom-pulse"), PULSE_MS);
    }

    const find = target => {
        const button = target && target.closest ? target.closest(SELECTOR) : null;
        return button && usable(button) ? button : null;
    };

    document.addEventListener("pointerdown", e => {
        const button = find(e.target);
        if (!button) return;
        const box = button.getBoundingClientRect();
        awaken(button, box.width ? (e.clientX - box.left) / box.width : 0.5, box.height ? (e.clientY - box.top) / box.height : 0.5);
    }, { passive: true });

    document.addEventListener("keydown", e => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const button = find(e.target);
        if (button) awaken(button, 0.5, 0.5);
    }, { passive: true });
}

