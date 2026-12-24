/* The colour of a credit card in the wallet, any RGB colour chosen on the card by the user to match the real or digital card. It is only how the card is drawn, so it is
   kept in this browser (localStorage["cardColors"], card id -> "#rrggbb"), not in the database; no colour chosen means the theme's own tint.
   The text on a chosen colour is white or near-black, whichever has more contrast (cardInk), so any colour stays readable. */

import { el } from "../core/util.js";

const KEY = "cardColors";
const HEX = /^#[\da-f]{6}(?![\da-f])/i;   // "#rrggbb"
const LIGHT_INK = "hsl(0 0% 100%)", DARK_INK = "hsl(220 25% 10%)";

function saved() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
}

export function cardColor(id) {
    const c = saved()[id];
    return typeof c === "string" && HEX.test(c) ? c : null;
}

export function setCardColor(id, hex) {
    const all = saved();
    if (hex && HEX.test(hex)) all[id] = hex.toLowerCase(); else delete all[id];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* private mode: the colour lasts until the page is reloaded */ }
}

/* The text colour with the better contrast on a background colour. */
export function cardInk(hex) {
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const n = parseInt(hex.slice(1), 16);
    const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0556 ? LIGHT_INK : DARK_INK;
}

/* Puts the chosen colour on a card button (or takes it off). */
export function paintCard(button, id) {
    const hex = cardColor(id);
    button.classList.toggle("wc-custom", !!hex);
    if (hex) { button.style.setProperty?.("--wc-c", hex); button.style.setProperty?.("--wc-fg", cardInk(hex)); }
    else { button.style.removeProperty?.("--wc-c"); button.style.removeProperty?.("--wc-fg"); }
}

/* The colour control on a card: a round swatch that opens the browser's colour picker (any RGB colour). onChange runs after each choice,
   to paint the card. */
export function cardPaintControl(id, onChange) {
    const input = el("input", { className: "wc-paint-input", type: "color", value: cardColor(id) || "#1d5fd0" });
    input.setAttribute("aria-label", "Card colour");
    input.title = "Card colour";
    input.addEventListener("input", () => { setCardColor(id, input.value); onChange(); });
    return el("span", { className: "wc-paint" }, input);
}
