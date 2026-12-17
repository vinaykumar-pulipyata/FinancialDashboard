/* The Venom symbiote buttons (css/venom.css): the little the stylesheet cannot do by itself. It watches the pointer and tells the button
   where it is, so the reflection on the black surface follows the cursor and the button leans a hair towards it (--vx, --vy, --tx, --ty),
   and on a press (or Enter or Space on a focused button) it starts the ripple from where it was pressed (--rx, --ry and the classes
   venom-pulse and venom-awake, which go again by themselves). It never stops an event, never waits for an animation and never touches a
   disabled button, so a click or a form submit goes through exactly as before. Nothing runs for a person who asked for reduced motion.
   Which buttons: the selector below, the same one as in the stylesheet; data-venom="off" on a button leaves it alone. */
import { wantsLessMotion } from "./util.js";

const SELECTOR = ".modal .btn-primary, .login-submit, .btn-venom";
const OFF = '[data-venom="off"]';
const LEAN_PX = 3;          // how far a button leans towards the pointer, at most
const PULSE_MS = 720, AWAKE_MS = 1200;

const percent = n => (Math.min(1, Math.max(0, n)) * 100).toFixed(1) + "%";

export function initVenom() {
    if (typeof document === "undefined" || wantsLessMotion()) return;
    let frame = 0, pending = null;

    const find = target => {
        const button = target && target.closest ? target.closest(SELECTOR) : null;
        return button && !button.matches(OFF) && !button.disabled ? button : null;
    };

    function follow() {
        frame = 0;
        const { button, x, y } = pending;
        pending = null;
        const box = button.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const fx = (x - box.left) / box.width, fy = (y - box.top) / box.height;
        button.style.setProperty("--vx", percent(fx));
        button.style.setProperty("--vy", percent(fy));
        button.style.setProperty("--tx", ((fx - 0.5) * 2 * LEAN_PX).toFixed(1) + "px");
        button.style.setProperty("--ty", ((fy - 0.5) * 2 * LEAN_PX * 0.6).toFixed(1) + "px");
    }

    function release(button) {
        for (const name of ["--tx", "--ty"]) button.style.removeProperty(name);
    }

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

    document.addEventListener("pointermove", e => {
        if (e.pointerType === "touch") return;   // a finger has nothing to follow
        const button = find(e.target);
        if (!button) return;
        pending = { button, x: e.clientX, y: e.clientY };
        if (!frame) frame = requestAnimationFrame(follow);
    }, { passive: true });

    document.addEventListener("pointerout", e => {
        const button = e.target && e.target.closest ? e.target.closest(SELECTOR) : null;
        if (button && !button.contains(e.relatedTarget)) release(button);
    }, { passive: true });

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
