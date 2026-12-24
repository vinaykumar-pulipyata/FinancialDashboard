/* The credit card wallet: in Accounts > Liabilities every active credit card is drawn as a card, under one summary of them all. Choosing a
   card opens that card's own row (its balance, Pay, Edit, statement cycles and monthly spending, built by accounts.js and passed in) in one
   panel directly under the row of cards it is in; choosing it again closes it, choosing another switches the panel. Only one panel is open.
   The grouping is only how the cards are drawn: every card stays its own account. The sums are in card-wallet-calc.js. */

import { cardPaintControl, paintCard } from "./card-colors.js";
import { creditLimits, cardDueDays, cardStatementDays } from "../core/state.js";
import { balanceInr, el, replay, rupees, setBarWidth, wantsLessMotion } from "../core/util.js";
import { cardNextBill, usageRing } from "./card-header.js";
import { cardAttention, cardTone, cardUsage, walletSummary } from "./card-wallet-calc.js";
import { setLiabilityOpen } from "./liability-fold.js";

const WC_MS = 280, WC_EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const USE_WORDS = { low: "Low use", mid: "Moderate use", high: "High use" };
let wcSelected = null;   // the card whose panel is open; kept until reload, so a redraw of Accounts keeps it open

const wcOrdinal = n => { const v = n % 100; return n + (["th", "st", "nd", "rd"][(v - 20) % 10] || ["th", "st", "nd", "rd"][v] || "th"); };
const wcDay = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* The utilization bar of the existing .usage-bar look, with the words beside it (the colour is never the only sign). */
function wcBar(key, usage) {
    const fill = el("span", { className: `usage-fill ${usage.state === "none" ? "low" : usage.state}` });
    setBarWidth(fill, key, Math.min(Math.max(usage.used ?? 0, 0), 100));
    return el("span", { className: "usage-bar wc-bar" }, fill);
}

/* One credit card as a card: name, chip, what is owed, what is available of the limit, the use of the limit, statement and due days. Nothing
   is made up: with no card number stored there is none on it, and with no issuer the tone comes from the account's id. */
function wcCard(card, selected) {
    const limit = creditLimits.get(card.id), usage = cardUsage(balanceInr(card), limit), bill = cardNextBill(card), attention = cardAttention(usage, bill);
    const days = [cardStatementDays.has(card.id) && `Statement ${wcOrdinal(cardStatementDays.get(card.id))}`, cardDueDays.has(card.id) && `Due ${wcOrdinal(cardDueDays.get(card.id))}`].filter(Boolean);
    let ring = null;
    if (limit > 0) {   // the exact share of the limit used, as a ring at the left (its label says the word for it too)
        const svg = usageRing(usage.used, "wc-ring-" + card.id, 1);
        svg.setAttribute("aria-label", `${usage.used.toFixed(1)}% of the limit used, ${USE_WORDS[usage.state].toLowerCase()}`);
        ring = el("span", { className: "wc-ring" }, svg);
    }
    const button = el("button", { className: `wc-card wc-tone-${cardTone(card.id)}` + (selected ? " selected" : "") + (attention ? " attention " + attention.kind : ""), type: "button" },
        el("span", { className: "wc-top" }, el("span", { className: "wc-name", textContent: card.name }),
            attention ? el("span", { className: "wc-flag", textContent: attention.text }) : el("span", { className: "wc-kind", textContent: "Credit card" })),
        el("span", { className: "wc-body" },
            el("span", { className: "wc-left" }, ...[el("span", { className: "wc-chip", ariaHidden: "true" }), ring].filter(Boolean)),
            el("span", { className: "wc-owed-block" }, el("span", { className: "wc-owed-label", textContent: "Outstanding" }), el("span", { className: "wc-owed", textContent: rupees(balanceInr(card)) }),
                el("span", { className: "wc-line", textContent: limit > 0 ? `${rupees(usage.available)} available of ${rupees(limit)}` : "No credit limit set" }))));
    paintCard(button, card.id);
    if (limit > 0) button.append(wcBar("wc-" + card.id, usage));
    if (days.length) button.append(el("span", { className: "wc-days", textContent: days.join(" · ") }));
    button.setAttribute("aria-expanded", String(selected));
    button.setAttribute("aria-controls", "wc-detail");
    button.setAttribute("aria-label", `${card.name}, ${rupees(balanceInr(card))} outstanding` + (limit > 0 ? `, ${usage.used.toFixed(1)}% of the limit used` : "")
        + (attention ? `, ${attention.text}` : "") + (selected ? ", details open" : ", press to open the details"));
    return button;
}

/* The summary above the cards: what is owed in all of them, the limit, the available credit, how much of the limit is used and what is coming up. */
function wcSummary(cards) {
    const bills = new Map(cards.map(c => [c.id, cardNextBill(c)]));
    const s = walletSummary({ cards, limits: creditLimits, bills });
    const usage = s.used === null ? { used: null, state: "none" } : { used: s.used, state: s.state };
    const fact = (label, value) => el("div", { className: "wc-fact" }, el("div", { className: "wc-fact-label", textContent: label }), el("div", { className: "wc-fact-value", textContent: value }));
    const upcoming = s.upcoming.count === 0 ? "No card bills to pay"
        : `${s.upcoming.count} ${s.upcoming.count === 1 ? "bill" : "bills"} to pay · ${rupees(s.upcoming.amount)}` + (s.upcoming.nextDate ? ` · next due ${wcDay(s.upcoming.nextDate)}` : "")
        + (s.upcoming.overdue ? ` · ${s.upcoming.overdue} overdue` : "");
    return el("div", { className: "wc-summary" },
        el("div", { className: "wc-hero" }, el("div", { className: "wc-hero-label", textContent: "Total outstanding" }), el("div", { className: "wc-hero-figure", textContent: rupees(s.outstanding) })),
        el("div", { className: "wc-facts" }, fact("Credit limit", s.limit > 0 ? rupees(s.limit) : "Not set"), fact("Available credit", s.limit > 0 ? rupees(s.available) : "–"), fact("Active cards", String(s.count))),
        el("div", { className: "wc-overall" }, s.used === null ? el("span", { className: "wc-use", textContent: "Utilization needs a credit limit on a card" })
            : el("span", { className: "wc-overall-row" }, wcBar("wc-all", usage), el("span", { className: "wc-use", textContent: `${s.used.toFixed(1)}% of the total limit used · ${USE_WORDS[usage.state]}` })),
            el("span", { className: "wc-upcoming" + (s.upcoming.overdue ? " overdue" : ""), textContent: upcoming + (s.attention ? ` · ${s.attention} ${s.attention === 1 ? "card needs" : "cards need"} a look` : "") })));
}

/* The columns the grid has right now, to know where a row of cards ends (3 when the page cannot say). */
function wcColumns(grid) {
    const template = typeof getComputedStyle === "function" ? getComputedStyle(grid).gridTemplateColumns : "";
    return template && template !== "none" ? template.split(" ").length : 3;
}

/* The whole Credit Cards section. cards: the active credit card accounts; renderDetail(card): the card's own row and what hangs under it. */
export function creditCardWallet(cards, renderDetail) {
    if (!cards.some(c => c.id === wcSelected)) wcSelected = null;
    const grid = el("div", { className: "wc-grid" });
    const buttons = new Map(), cells = new Map();   // the card button, and the cell round it that also holds its colour control
    let panel = null;

    const arrange = () => {
        const nodes = cards.map(c => cells.get(c.id));
        if (panel && wcSelected !== null) {
            const at = cards.findIndex(c => c.id === wcSelected), columns = wcColumns(grid);
            nodes.splice(Math.min(Math.floor(at / columns) * columns + columns, nodes.length), 0, panel);   // after the last card of the selected card's row
        }
        grid.replaceChildren(...nodes);
    };
    const detailFor = id => renderDetail(cards.find(c => c.id === id));
    const mark = () => cards.forEach(c => {
        const on = c.id === wcSelected, b = buttons.get(c.id);
        b.classList.toggle("selected", on);
        b.setAttribute("aria-expanded", String(on));
    });
    const openPanel = (id, animate) => {
        const fresh = !panel;
        if (fresh) panel = el("div", { className: "wc-detail", id: "wc-detail" });
        panel.replaceChildren(detailFor(id));
        panel.setAttribute("role", "region");
        panel.setAttribute("aria-label", `${cards.find(c => c.id === id).name} details`);
        arrange();
        if (!animate || wantsLessMotion() || typeof panel.animate !== "function") return;
        if (!fresh) { replay(panel, "wc-swap"); return; }
        const height = panel.offsetHeight;                          // an accordion has no transform to animate, so its height grows once
        panel.style.overflow = "hidden";                            // only while it grows, so nothing inside is ever cut off after
        const grow = panel.animate([{ height: "0px", opacity: 0 }, { height: height + "px", opacity: 1 }], { duration: WC_MS, easing: WC_EASE });
        grow.onfinish = () => { panel.style.overflow = ""; };
    };
    const closePanel = animate => {
        const closing = panel;
        panel = null;
        const done = () => { if (closing) closing.remove(); };
        if (!closing || !animate || wantsLessMotion() || typeof closing.animate !== "function") { done(); return; }
        closing.animate([{ height: closing.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: WC_MS, easing: WC_EASE }).onfinish = done;
        closing.style.overflow = "hidden";
    };

    for (const c of cards) {
        const button = wcCard(c, c.id === wcSelected);
        button.addEventListener("click", () => {
            const closing = wcSelected === c.id;
            if (wcSelected !== null) setLiabilityOpen(wcSelected, false);
            wcSelected = closing ? null : c.id;
            if (!closing) setLiabilityOpen(c.id, true);
            mark();
            if (closing) closePanel(true); else openPanel(c.id, true);
            button.focus();
        });
        buttons.set(c.id, button);
        cells.set(c.id, el("div", { className: "wc-cell" }, button, cardPaintControl(c.id, () => paintCard(button, c.id))));   // a control cannot sit inside the button
    }
    if (wcSelected !== null) { setLiabilityOpen(wcSelected, true); openPanel(wcSelected, false); } else arrange();

    return el("section", { className: "wc-section", ariaLabel: "Credit cards" },
        el("div", { className: "wc-head" }, el("h3", { className: "wc-title", textContent: "Credit cards" }),
            el("span", { className: "wc-count", textContent: `${cards.length} ${cards.length === 1 ? "card" : "cards"}` })),
        wcSummary(cards), grid);
}
