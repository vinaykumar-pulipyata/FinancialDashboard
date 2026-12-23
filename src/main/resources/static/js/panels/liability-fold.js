/* The ▸ / ▾ before the name of a loan or credit card in the Accounts view (Liabilities level): it opens and closes what sits under the
   row (a card's statement cycles, a loan's transactions). Which ones are open is kept until the page is reloaded. */

import { el } from "../core/util.js";

const liabilitiesOpen = new Set();   // account ids whose details are showing

export const liabilityOpen = id => liabilitiesOpen.has(id);

/* Opens or closes what sits under a card without its toggle (the credit card wallet does it when a card is chosen). */
export const setLiabilityOpen = (id, open) => { open ? liabilitiesOpen.add(id) : liabilitiesOpen.delete(id); };

/* The toggle button for one loan or card. redraw() draws the Accounts view again after a click. */
export function liabilityToggle(account, redraw) {
    const open = liabilityOpen(account.id);
    const label = `${open ? "Collapse" : "Expand"} ${account.name}`;
    const toggle = el("button", { className: "icon-btn ledger-toggle", type: "button", textContent: open ? "▾" : "▸", title: label });
    toggle.setAttribute("aria-label", label);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.addEventListener("click", () => { open ? liabilitiesOpen.delete(account.id) : liabilitiesOpen.add(account.id); redraw(); });
    return toggle;
}
