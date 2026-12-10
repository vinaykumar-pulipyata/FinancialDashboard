/* The bar and sentence drawn from glance-calc.js: the same look as the Emergency Fund card's progress bar, so the four cards read alike. */

import { el, growsOnce, setBarWidth } from "../core/util.js";

export function glanceBar(glance, key) {
    if (!glance) return null;
    const fill = el("div", { className: "ef-fill" + (glance.state === "good" ? " reached" : glance.state === "close" ? " close" : " short") + (growsOnce("glance-" + key) ? " grow" : "") });
    setBarWidth(fill, "glance-" + key, Math.round(glance.ratio * 1000) / 10);
    const bar = el("div", { className: "ef-bar glance-bar" }, fill);
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", glance.text);
    return el("div", { className: "glance" }, bar, el("div", { className: "ef-progress-text", textContent: glance.text }));
}
