/* A tiny celebration: a few small pieces fly out of a point and fade, for the moment something is completed (a reminder ticked).
   The pieces live in their own fixed layer on the page, not inside the row, because the row is drawn again as soon as the change
   is saved. Nothing happens for a person who asked for less motion, or where the browser cannot animate. */
import { el, wantsLessMotion } from "./util.js";

const PIECES = 14;
const COLOURS = ["--color-accent", "--color-pos", "--color-gold", "--color-accent-2", "--color-warn"];

/* node: the element the pieces come out of (its centre). */
export function celebrate(node) {
    if (wantsLessMotion() || !node || !node.getBoundingClientRect || !document.body) return;
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const layer = el("div", { className: "celebrate-layer" });
    layer.setAttribute("aria-hidden", "true");
    let running = 0;
    for (let i = 0; i < PIECES; i++) {
        const piece = el("span", { className: "celebrate-piece" });
        piece.style.left = x + "px";
        piece.style.top = y + "px";
        piece.style.background = `var(${COLOURS[i % COLOURS.length]})`;
        if (i % 3 === 0) piece.style.borderRadius = "50%";
        layer.append(piece);
        if (typeof piece.animate !== "function") continue;
        const angle = (Math.PI * 2 * i) / PIECES + (Math.random() - 0.5) * 0.5;
        const distance = 22 + Math.random() * 22;
        const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance - 6;   // a little lift, then they settle
        running++;
        const run = piece.animate([
            { transform: "translate(-50%, -50%) scale(0.4) rotate(0deg)", opacity: 1 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${Math.round(Math.random() * 360)}deg)`, opacity: 1, offset: 0.55 },
            { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 14}px)) scale(0.6) rotate(${Math.round(Math.random() * 540)}deg)`, opacity: 0 },
        ], { duration: 650 + Math.random() * 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
        run.onfinish = () => { if (--running === 0) layer.remove(); };
    }
    if (running === 0) return;   // nothing could animate: leave no layer behind
    document.body.append(layer);
}
