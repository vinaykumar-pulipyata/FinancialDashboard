/* Tilt: a card leans towards the mouse, up to `max` degrees (10 by default) at its very edge: the pointer to the right turns its face
   to the right, the pointer above turns it up. It follows the pointer at most once per frame and swings back flat when the pointer
   leaves. The tilt is on `wrap`, an element around the card, so the card's own entrance animation and press feedback keep their transform.
   Only for a mouse or a pen (touch has no pointer to follow) and not for a person who asked for less motion. */
import { wantsLessMotion } from "./util.js";

const PERSPECTIVE = 900;

export function attachTilt(wrap, card = wrap, max = 10) {
    if (typeof window === "undefined" || typeof requestAnimationFrame !== "function") return;
    if (wantsLessMotion() || !window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let queued = false, rx = 0, ry = 0;
    const apply = () => { queued = false; wrap.style.transform = `perspective(${PERSPECTIVE}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; };
    wrap.addEventListener("pointermove", e => {
        if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        const box = card.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const dx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width - 0.5) * 2));
        const dy = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height - 0.5) * 2));
        ry = dx * max;     // pointer to the right: the face turns to the right
        rx = -dy * max;    // pointer above: the face turns up
        card.style.setProperty("--gx", (e.clientX - box.left).toFixed(0) + "px");   // where the border glow is brightest (css/motion.css)
        card.style.setProperty("--gy", (e.clientY - box.top).toFixed(0) + "px");
        wrap.classList.add("tilting");
        if (!queued) { queued = true; requestAnimationFrame(apply); }
    });
    wrap.addEventListener("pointerleave", () => {
        rx = 0; ry = 0;
        wrap.classList.remove("tilting");
        wrap.style.transform = "";
    });
}
