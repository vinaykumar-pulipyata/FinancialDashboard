/* Expand: a card grows to fill the place its page opens in, instead of the page flipping over. A plain coloured shape (the card's own
   colour and corners) is flown from the card's box to the target's box above the page, then fades away, uncovering the new view that
   was put in place underneath. Call it before the page redraws (the card is measured now). Nothing happens for a person who asked
   for less motion, or where the browser cannot animate: the new view is simply there. */
import { el, wantsLessMotion } from "./util.js";

const EXPAND_MS = 780;

let origin = null;   // which card the page last grew from, so Back can shrink into the same one

export function expandFrom(card, target, key = null) {
    origin = key;
    if (!card || !target || wantsLessMotion() || typeof document === "undefined" || !document.body) return;
    const from = card.getBoundingClientRect(), to = target.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const look = getComputedStyle(card);
    const shape = el("div", { className: "expand-shape" });
    shape.setAttribute("aria-hidden", "true");
    if (typeof shape.animate !== "function") return;
    shape.style.background = look.backgroundColor;
    shape.style.borderRadius = look.borderRadius;
    const box = r => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    document.body.append(shape);
    const run = shape.animate([
        { ...box(from), opacity: 1 },
        { ...box(to), opacity: 1, offset: 0.6 },
        { ...box(to), opacity: 0 },
    ], { duration: EXPAND_MS, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" });
    run.onfinish = () => shape.remove();
    run.oncancel = () => shape.remove();
}

/* The way back: the page shrinks into the card it grew from. Call it once the cards are on show again (the card is measured now).
   `key` of the card is the one given to expandFrom; the shape is the card's colour, fades in over the page, shrinks to the card
   and fades away, uncovering the card. Same reduced-motion rule as expandFrom. */
export function collapseInto(cardOf, source) {
    const card = origin == null ? null : cardOf(origin);
    if (!card || !source || wantsLessMotion() || typeof document === "undefined" || !document.body) return;
    const to = card.getBoundingClientRect(), from = source.getBoundingClientRect();
    if (!to.width || !from.width) return;
    const look = getComputedStyle(card);
    const shape = el("div", { className: "expand-shape" });
    shape.setAttribute("aria-hidden", "true");
    if (typeof shape.animate !== "function") return;
    shape.style.background = look.backgroundColor;
    shape.style.borderRadius = look.borderRadius;
    const box = r => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    document.body.append(shape);
    const run = shape.animate([
        { ...box(from), opacity: 0 },
        { ...box(from), opacity: 1, offset: 0.15 },
        { ...box(to), opacity: 1, offset: 0.8 },
        { ...box(to), opacity: 0 },
    ], { duration: EXPAND_MS, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" });
    run.onfinish = () => shape.remove();
    run.oncancel = () => shape.remove();
}
