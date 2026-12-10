/* Popovers: a small note that belongs to a trigger. It opens on click, on Enter or Space, and on keyboard focus; the mouse can still just hover
   (the style sheet shows it on hover), so it is never hover-only and a touch tablet can open it with a tap. Escape or a click elsewhere closes
   it and focus stays on its trigger. Only one is open at a time. The note's text is set as text, never as markup. */

import { el } from "./util.js";

let openTrigger = null;
let popoverDocumentBound = false;

/* Keeps a note inside the window: shifts it left or right by the amount it sticks out. */
function keepInWindow(panel) {
    if (typeof panel.getBoundingClientRect !== "function") return;
    panel.style.transform = "";
    const box = panel.getBoundingClientRect();
    const margin = 8;
    let shift = 0;
    if (box.right > window.innerWidth - margin) shift = window.innerWidth - margin - box.right;
    if (box.left + shift < margin) shift = margin - box.left;
    if (shift) panel.style.transform = `translateX(${Math.round(shift)}px)`;
}

export function closePopover() {
    if (!openTrigger) return;
    openTrigger.setAttribute("aria-expanded", "false");
    openTrigger = null;
}

function togglePopover(trigger, panel) {
    if (openTrigger === trigger) { closePopover(); return; }
    closePopover();
    trigger.setAttribute("aria-expanded", "true");
    openTrigger = trigger;
    keepInWindow(panel);
}

/* Makes `trigger` open and close `panel`. The trigger gets the button role and aria-expanded, and the panel is tied to it with aria-describedby. */
export function attachPopover(trigger, panel) {
    if (!panel.id) panel.id = `popover${Math.random().toString(36).slice(2, 8)}`;
    panel.setAttribute("role", "tooltip");
    trigger.setAttribute("role", "button");
    if (!trigger.hasAttribute("tabindex")) trigger.setAttribute("tabindex", "0");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-describedby", panel.id);
    trigger.addEventListener("click", () => togglePopover(trigger, panel));
    trigger.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); togglePopover(trigger, panel); }
        else if (event.key === "Escape" && openTrigger === trigger) { event.preventDefault(); event.stopPropagation(); closePopover(); }
    });
    trigger.addEventListener("focus", () => keepInWindow(panel));
    trigger.addEventListener("mouseenter", () => keepInWindow(panel));
    if (!popoverDocumentBound) {
        popoverDocumentBound = true;
        document.addEventListener("click", event => { if (!event.target || !openTrigger || !openTrigger.contains(event.target)) closePopover(); });   // a click on the open trigger is its own toggle
    }
    return trigger;
}

/* The small "i" that explains something: a trigger with a note, built as the style sheet expects. */
export function infoTag(text, label = "More information") {
    const panel = el("span", { className: "info-tooltip", textContent: text });
    const tag = el("span", { className: "info-tag" }, "i", panel);
    tag.setAttribute("aria-label", label);
    return attachPopover(tag, panel);
}
