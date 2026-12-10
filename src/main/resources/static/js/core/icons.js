/* Icons. Every icon the dashboard draws is a <symbol> in panels/icons.html (one inline sprite, loaded into the page at start-up), and
   svgIcon(name) makes the small <svg><use href="#i-name"></svg> that shows it. The line style (24px grid, 1.5px stroke, round ends,
   currentColor) is in css/utilities.css (.icon), so an icon takes the colour of the text around it and follows the theme.

   It is safe by construction: the name must be one of ICON_NAMES (a name that is not falls back to a neutral dashed circle, and the
   first time it happens a code is logged, never the name), the element is built with createElementNS and setAttribute, and nothing is
   ever put together as markup, so no text from the database can reach the href or the label. Use it for icons only; amounts and names
   still go through el() and textContent. */

import { clientLog } from "./client-log.js";

const ICON_NS = "http://www.w3.org/2000/svg";

/* The symbols in panels/icons.html, by the name after "i-". icons.test.js checks the two lists are the same. */
export const ICON_NAMES = Object.freeze([
    // places
    "overview", "list", "calendar", "target", "bar-chart", "pie-chart", "lightbulb", "wallet", "trending-up", "notebook", "bell", "settings",
    // actions
    "plus", "search", "filter", "x", "check", "check-circle", "chevron-left", "chevron-right", "chevron-up", "chevron-down", "arrow-left",
    "menu", "more", "eye", "eye-off", "lock", "unlock", "shield-check", "pencil", "trash", "download", "upload", "repeat", "tag",
    // look
    "sun", "moon", "palette",
    // data and status
    "database", "receipt", "rupee", "alert", "alert-circle", "info",
    // kinds of transaction: money in, money out, money moved
    "income", "expense", "transfer",
    // kinds of account
    "landmark", "credit-card", "banknote", "piggy-bank", "home", "car", "gem", "users", "circle-dashed", "folder", "life-buoy",
]);

const KNOWN_ICONS = new Set(ICON_NAMES);
const ICON_SIZES = [16, 20, 24];   // pixels; anything else becomes 20
let unknownIconLogged = false;

/* A new <svg> showing the icon `name`.
     size       16, 20 (the default) or 24 pixels.
     label      what a screen reader says. Give one when the icon stands alone (an icon-only button's icon is better left without one
                and the button given the aria-label); leave it out when text beside it says the same, and the icon is hidden from
                assistive technology.
     className  extra classes, added after "icon". */
export function svgIcon(name, { size = 20, label = "", className = "" } = {}) {
    const known = KNOWN_ICONS.has(name);
    if (!known && !unknownIconLogged) {
        unknownIconLogged = true;
        clientLog("WARN", "icons.unknown-name");
    }
    const px = ICON_SIZES.includes(size) ? size : 20;
    const svg = document.createElementNS(ICON_NS, "svg");
    svg.setAttribute("class", className ? `icon ${className}` : "icon");
    svg.setAttribute("width", String(px));
    svg.setAttribute("height", String(px));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("focusable", "false");
    if (label) {
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", String(label));
    } else {
        svg.setAttribute("aria-hidden", "true");
    }
    const use = document.createElementNS(ICON_NS, "use");
    use.setAttribute("href", `#i-${known ? name : "circle-dashed"}`);
    svg.append(use);
    return svg;
}

/* Start-up check: the sprite was loaded with the other panels. If it was not, every icon would be an empty box, so say so in the log. */
export function initIcons() {
    if (!document.getElementById(`i-${ICON_NAMES[0]}`)) clientLog("ERROR", "icons.sprite-missing", "panels/icons.html");
}
