/* The sliding pill under the chosen button of a row of buttons (the view tabs, the Calendar's display chips). One pill per row, placed
   from the button that has the class "active", so it follows wrapping, the sidebar opening or folding and a font that arrives late
   (a ResizeObserver on the row). move(true) glides: the pill stretches across both buttons, then draws itself in over the new one
   (on another row of a wrapped bar it just moves). With no button active (Notes, Reminders...) it fades out where it was. The look of
   the pill and the "has-indicator" row are in css/workspace.css. Not for a person who asked for less motion: the pill jumps. */
import { el, wantsLessMotion } from "./util.js";

const GLIDE_MS = 800, GLIDE_EASING = "cubic-bezier(0.32, 0.72, 0.0, 1)";

/* row: the element holding the buttons; buttonSelector: which children are the buttons; pillClass: the pill's own class. */
export function createTabIndicator(row, buttonSelector, pillClass) {
    if (!row || row.querySelector("." + pillClass)) return null;
    const pill = el("span", { className: pillClass });
    row.classList.add("has-indicator");
    row.prepend(pill);
    let was = null;   // { x, y, w } where the pill was last put

    function move(glide = false) {
        const tab = row.querySelector(buttonSelector + ".active");
        pill.classList.toggle("off", !tab);
        if (!tab || tab.offsetWidth === undefined) return;
        const now = { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth };
        pill.style.width = now.w + "px";
        pill.style.height = tab.offsetHeight + "px";
        pill.style.transform = `translate(${now.x}px, ${now.y}px)`;
        if (now.w > 0 && !pill.classList.contains("ready")) requestAnimationFrame?.(() => pill.classList.add("ready"));   // the first placing does not glide in from the corner
        if (glide && was) glideTo(pill, was, now);
        was = now;
    }

    move();
    if (typeof ResizeObserver === "function") new ResizeObserver(() => move()).observe(row);
    return { move };
}

function glideTo(pill, was, now) {
    if ((was.x === now.x && was.y === now.y) || typeof pill.animate !== "function" || wantsLessMotion()) return;
    const frames = [{ transform: `translate(${was.x}px, ${was.y}px)`, width: was.w + "px" }];
    if (was.y === now.y) {
        const left = Math.min(was.x, now.x), right = Math.max(was.x + was.w, now.x + now.w);
        frames.push({ transform: `translate(${left}px, ${now.y}px)`, width: (right - left) + "px", offset: 0.45 });
    }
    frames.push({ transform: `translate(${now.x}px, ${now.y}px)`, width: now.w + "px" });
    pill.animate(frames, { duration: GLIDE_MS, easing: GLIDE_EASING });
}
