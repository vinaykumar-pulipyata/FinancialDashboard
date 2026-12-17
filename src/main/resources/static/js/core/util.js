/* Small helpers used by every panel. */

import { CURRENCIES } from "./constants.js";

export const $ = id => document.getElementById(id);
export const rupees = n => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
/* Always two decimals, 1,000.00: for figures that are read down a column (the net worth sum). */
export const rupees2 = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/* An amount in an account's own currency: rupees for INR (or when the account has none), else the symbol and the currency's decimals
   (VND has none). `balanceInr(a)` is the account's balance in rupees, which is what every total adds up. */
export function inCurrency(n, currency) {
    if (!currency || currency === "INR") return rupees(n);
    const info = CURRENCIES[currency];
    if (!info) return rupees(n);
    return info.symbol + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: info.decimals });
}
export const balanceInr = a => Number(a.balanceInr ?? a.balance);
export const isoDay = d => d.toLocaleDateString("en-CA");   // yyyy-mm-dd in local time

/* The date `count` months after `from` (before it, if negative), keeping the day of the month where the month is long
   enough and using the month's last day where it is not: 31 May minus 3 months is 28 (or 29) February, not 3 March. */
export function addMonthsClamped(from, count) {
    const first = new Date(from.getFullYear(), from.getMonth() + count, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return new Date(first.getFullYear(), first.getMonth(), Math.min(from.getDate(), last));
}

export function formatDate(iso) {
    return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/* The "bill due on day ..." box of a credit card: empty is fine (null); otherwise a whole day from 1 to 31. Anything else is
   undefined, which the caller reports. */
export function parseDueDay(raw) {
    if (String(raw).trim() === "") return null;
    const day = Number(raw);
    return Number.isInteger(day) && day >= 1 && day <= 31 ? day : undefined;
}

/* 1 -> "1st", 22 -> "22nd", 13 -> "13th". */
export function ordinal(n) {
    const tens = n % 100, ones = n % 10;
    return n + (tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th");
}

/* Builds a DOM element: el("div", { className: "x" }, child, ...) */
export function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.flat());   // a child may be a list, such as markedLabel(text)
    return node;
}

/* The login. The dashboard has its own login page (panels/login.html): the password typed there is kept as a Basic login for this tab
   only (sessionStorage, so it is gone when the tab closes, as the browser's own sign-in used to be) and sent with every call to /api. */
const LOGIN_KEY = "login";
export const USERNAME = "admin";
let login = null;   // the Authorization header value, "" for none; null until it has been read from the tab's storage

export function loginHeader() {
    if (login === null) {
        try { login = sessionStorage.getItem(LOGIN_KEY) || ""; } catch (e) { login = ""; }
    }
    return login;
}

/* Remembers the password as the login of this tab. The user name is always admin; the text is sent as UTF-8, as the browsers do. */
export function setLogin(password) {
    const bytes = new TextEncoder().encode(USERNAME + ":" + password);
    login = "Basic " + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
    try { sessionStorage.setItem(LOGIN_KEY, login); } catch (e) { /* storage blocked: the login lasts until the page is reloaded */ }
}

export function clearLogin() {
    login = "";
    try { sessionStorage.removeItem(LOGIN_KEY); } catch (e) { /* nothing was kept */ }
}

/* The headers of a call to /api with this tab's login added (when there is one). */
export const withLogin = headers => ({ ...headers, ...(loginHeader() ? { Authorization: loginHeader() } : {}) });

/* The loading skeleton (Dashboard.html) goes at once, so nothing sits under it; the dashboard, the login page and the first-run wizard all remove it. */
export function removeSkeleton() {
    document.getElementById("pageSkeleton")?.remove();
}

/* Calls the backend API. Throws an Error carrying the server's message when a call fails. A 401 while this tab holds a login means the
   password was changed or reset somewhere else: the login is dropped and the page starts again, at the login page. */
export async function api(path, options) {
    const res = await fetch(path, {
        cache: "no-store",
        ...options,
        headers: withLogin({ "Content-Type": "application/json", "X-Requested-With": "FinancialDashboard" }),   // changes must say they come from here
        body: options && options.body ? JSON.stringify(options.body) : undefined
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
        if (res.status === 401 && loginHeader()) { clearLogin(); if (typeof location !== "undefined") location.reload(); }
        throw new Error((data && data.error) || "Something went wrong (" + res.status + ")");
    }
    return data;
}

/* The page redraws after every action. A progress bar should grow in only the first time it appears, not flicker on
   each redraw, so the first call for a key says yes and every later call says no. */
const barsShown = new Set();
export function growsOnce(key) {
    if (barsShown.has(key)) return false;
    barsShown.add(key);
    return true;
}

/* A row, card or tile that is new on the page rises in (css/motion.css .rise); one already shown is left alone. */
export function riseOnce(node, key) {
    if (growsOnce(key)) node.classList.add("rise");
    return node;
}

/* A bar's width, remembered by key. When a bar is drawn again with a different value, it slides from the old width to the new
   one (css .shift reads --from) instead of jumping; a bar drawn for the first time just takes its width (and grows in). */
const barPercents = new Map();
export function setBarWidth(fill, key, pct) {
    fill.style.width = pct + "%";
    const before = barPercents.get(key);
    barPercents.set(key, pct);
    if (before !== undefined && before !== pct) {
        fill.style.setProperty?.("--from", before + "%");
        fill.classList.add("shift");
    }
}

/* A saved row is lit briefly once the page has redrawn: flashOnNext("txn-row-5") before the redraw, and the row built for that
   key takes the class .flash. A row that is new on the page rises in instead, so it does not take it (see txnRowElement). */
const flashKeys = new Set();
export function flashOnNext(key) { flashKeys.add(key); }
export function takeFlash(key) { return flashKeys.delete(key); }

/* Starts a CSS animation class again from the beginning, even if the node already has it. */
export function replay(node, className) {
    node.classList.remove(className);
    node.getBoundingClientRect?.();   // reading the layout makes the browser see the class as gone, so adding it restarts the animation (offsetWidth would not do: an svg has none)
    node.classList.add(className);
}

/* Lets the rows matching the selector collapse away, then resolves so the caller can redraw without them. Resolves at once
   when nothing matches or the person asked for less motion. */
export function collapseOut(selector, ms = 200) {
    const rows = typeof document === "undefined" ? [] : [...document.querySelectorAll(selector)];
    if (rows.length === 0 || wantsLessMotion()) return Promise.resolve();
    rows.forEach(row => row.classList.add("collapse"));
    return new Promise(resolve => setTimeout(resolve, ms));
}

/* The value part-way through a count: eased out, so it moves fast first and settles gently. progress runs 0 to 1. */
function tween(from, to, progress) {
    const p = Math.min(1, Math.max(0, progress));
    return from + (to - from) * (1 - (1 - p) ** 3);
}

export const wantsLessMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Shows `format(value)` in the node, counting from `from` to `to` over `ms`. With no animation frames (a test page) or for a
   person who asked for less motion it shows the end value at once. A new count on the same node replaces the old one. */
export function countTo(node, from, to, format, ms = 600) {
    if (node._countFrame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(node._countFrame);
    node._countFrame = 0;
    cancelGlide(node);
    if (from === to || wantsLessMotion() || typeof requestAnimationFrame !== "function") {
        node.textContent = format(to);
        return;
    }
    let start = null;
    const step = now => {
        if (start === null) start = now;
        const progress = (now - start) / ms;
        node.textContent = format(progress >= 1 ? to : tween(from, to, progress));
        node._countFrame = progress >= 1 ? 0 : requestAnimationFrame(step);
    };
    node._countFrame = requestAnimationFrame(step);
}

/* Stops a count that is running and puts `text` in the node (used when the amount is hidden again). */
export function stopCount(node, text) {
    if (node._countFrame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(node._countFrame);
    node._countFrame = 0;
    cancelGlide(node);   // a hidden amount must never be overwritten by a glide that is still running
    node.textContent = text;
}

/* A figure that follows a moving target smoothly (the time scrubber): every frame it closes about a quarter of the gap to the target, so it starts quickly and
   settles softly in about 150 ms, and a new target in the middle of a glide just changes the gap: nothing restarts, so a handle that is dragged back and forth
   never makes the number stutter. `from` is where the first glide on a node starts. With no animation frames or for a person who asked for less motion the
   number takes the target at once. */
export function glideTo(node, target, format, from = target) {
    const state = node._glide || (node._glide = { value: from, target, frame: 0 });
    state.target = target;
    if (node._countFrame && typeof cancelAnimationFrame === "function") { cancelAnimationFrame(node._countFrame); node._countFrame = 0; }
    if (wantsLessMotion() || typeof requestAnimationFrame !== "function") {
        cancelGlide(node);
        node.textContent = format(target);
        node._glide = { value: target, target, frame: 0 };
        return;
    }
    if (state.frame) return;   // the glide that is running picks the new target up
    const step = () => {
        const gap = state.target - state.value;
        if (Math.abs(gap) < 0.005) {
            state.value = state.target;
            state.frame = 0;
            node.textContent = format(state.value);
            return;
        }
        state.value += gap * 0.28;
        node.textContent = format(state.value);
        state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
}

/* Stops a glide where it is (stopCount and countTo call it before they write their own text). */
export function cancelGlide(node) {
    const state = node._glide;
    if (state && state.frame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(state.frame);
    node._glide = null;
}

/* A small drawn mark from the icon sprite (panels/icons.html): alone in a button, or in front of a label. `name` is one of ICON_NAMES in core/icons.js and is always
   a fixed constant in the code, never data; an unknown name draws as a dashed circle. */
export function iconMark(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon mark-icon");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-" + name);
    svg.append(use);
    return svg;
}

/* An icon and a text: markedLabel("lock", "Ring-fenced.") -> [the lock, " Ring-fenced."], to spread into el(...) as children. */
export function markedLabel(name, text) {
    return [iconMark(name), " " + text];
}
