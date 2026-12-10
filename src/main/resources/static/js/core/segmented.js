/* Segmented controls: a short row of buttons of which exactly one is chosen (Income | Expense | Transfer, Calendar | Expenses | Income).
   enhanceSegmented upgrades a row that already exists, so the page's own click handlers keep doing the work:
     - the row is a radio group (or a tab list), each button a radio (or tab) that says whether it is the chosen one;
     - only the chosen button is in the Tab order; the arrow keys, Home and End move to a neighbour and choose it (by clicking it);
     - it follows the page when the page changes the choice (the ".active" class or aria-pressed).
   segmented() builds a new row. */

import { el } from "./util.js";

/* What the page says is chosen: its ".active" class or aria-pressed (our own aria-checked is an output, never read back). */
const isChosen = button => button.classList.contains("active") || button.getAttribute("aria-pressed") === "true";

/* Brings roles, aria-checked and tabindex in line with which button is chosen. */
export function syncSegmented(group, kind = "radio") {
    const buttons = [...group.querySelectorAll("button")];
    const chosenNow = buttons.map(isChosen);   // read before aria-pressed is taken away below
    const at = chosenNow.indexOf(true);
    const stop = at >= 0 ? at : Math.max(buttons.findIndex(b => !b.classList.contains("hidden")), 0);   // nothing chosen: the first can still be reached
    const state = kind === "tab" ? "aria-selected" : "aria-checked";
    buttons.forEach((button, i) => {
        button.setAttribute("role", kind === "tab" ? "tab" : "radio");
        button.setAttribute(state, String(chosenNow[i]));
        button.setAttribute("tabindex", i === stop ? "0" : "-1");
        button.removeAttribute("aria-pressed");   // a radio or a tab is not a toggle button
    });
}

export function enhanceSegmented(group, { label = "", kind = "radio" } = {}) {
    group.setAttribute("role", kind === "tab" ? "tablist" : "radiogroup");
    if (label) group.setAttribute("aria-label", label);
    syncSegmented(group, kind);
    group.addEventListener("click", () => syncSegmented(group, kind));   // after the button's own handler has changed the choice
    group.addEventListener("keydown", event => {
        const movement = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        const buttons = [...group.querySelectorAll("button")].filter(b => !b.classList.contains("hidden") && !b.disabled);
        if (!buttons.length || (!movement && event.key !== "Home" && event.key !== "End")) return;
        let at = buttons.indexOf(document.activeElement);
        if (at < 0) at = Math.max(buttons.findIndex(isChosen), 0);   // the page may have moved focus on (into its form) after the last choice: go on from the chosen one
        const next = event.key === "Home" ? buttons[0] : event.key === "End" ? buttons[buttons.length - 1]
            : buttons[(at + movement + buttons.length) % buttons.length];
        event.preventDefault();
        next.click();
        next.focus();   // the choice may move focus into the page's form; an arrow key keeps it on the choices
        syncSegmented(group, kind);   // a click on a button reaches the group by bubbling; this makes the keyboard path certain too
    });
    if (typeof MutationObserver === "function") {
        new MutationObserver(() => syncSegmented(group, kind)).observe(group, { attributes: true, subtree: true, attributeFilter: ["class", "aria-pressed"] });
    }
    return group;
}

/* A new segmented control. options: [{ value, label }], value (the chosen one), onChange(value), label (what a screen reader calls the group). */
export function segmented({ options, value, onChange, label = "" }) {
    const group = el("div", { className: "segmented" });
    for (const option of options) {
        const button = el("button", { type: "button", className: option.value === value ? "active" : "", textContent: option.label });
        button.dataset.value = String(option.value);
        button.addEventListener("click", () => {
            group.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === button));
            syncSegmented(group);
            if (onChange) onChange(option.value);
        });
        group.append(button);
    }
    return enhanceSegmented(group, { label });
}
