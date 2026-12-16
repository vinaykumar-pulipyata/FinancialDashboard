/* A soft spotlight that follows the mouse over the whole page: one fixed, click-through layer holding a radial glow centred on the
   pointer (css/motion.css, .cursor-spotlight). The position goes in as two custom properties, at most once per frame. It is only
   for a mouse or a trackpad (a touch screen has no pointer to follow) and not for a person who asked for less motion. It fades out
   when the pointer leaves the window. */
import { el, wantsLessMotion } from "./util.js";

export function initSpotlight() {
    if (typeof document === "undefined" || typeof window === "undefined" || typeof requestAnimationFrame !== "function") return;
    if (wantsLessMotion() || !window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const layer = el("div", { className: "cursor-spotlight" });
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    let x = 0, y = 0, queued = false;
    const paint = () => {
        queued = false;
        layer.style.setProperty("--mx", x + "px");
        layer.style.setProperty("--my", y + "px");
    };
    document.addEventListener("pointermove", e => {
        if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        x = e.clientX; y = e.clientY;
        layer.classList.add("on");
        if (!queued) { queued = true; requestAnimationFrame(paint); }
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => layer.classList.remove("on"));
    window.addEventListener("blur", () => layer.classList.remove("on"));
}
