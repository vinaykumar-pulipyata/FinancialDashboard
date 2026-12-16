/* The view card, the main part of the page under the header. Seven tab buttons (Calendar, Transactions, Budgets, Spending Review, Stats, Accounts, Net worth) and three in the sidebar (Reminders and Notes in the Organiser group, Categories in the Categories group; a chosen level is a view under Accounts) choose what it shows, and
   every change turns the card over. It has two faces: the view on show is on one, the next view is moved onto the other
   before the turn, and the old one goes back to the holder once the turn has finished. Calendar is on show first. */

import { $, el } from "../core/util.js";
import { renderNetWorth } from "./net-worth.js";
import { showCategories } from "./categories.js";
import { showImport } from "./import.js";
import { loadNotes } from "./notes.js";
import { toastError } from "../core/toast.js";

const WS_VIEW_IDS = { import: "importView", calendar: "calendarView", transactions: "txnView", stats: "statsView", insights: "insightsView", budgets: "budgetsView", accounts: "accountsView", level: "levelView", networth: "networthView", notes: "notesView", reminders: "remindersView", categories: "categoriesView" };
const WS_NO_RANGE = new Set(["accounts", "level", "notes", "reminders", "stats", "insights", "budgets", "categories", "import"]);   // views that hide the Today / From / To row
const WS_NO_ADD = new Set(["networth", "stats", "reminders", "insights", "budgets", "categories", "import"]);                          // views that hide the red + (new transaction)
const FLIP_MS = 680;   // a little longer than the turn in flip.css (--flip-dur, 640 ms)
export let wsView = "calendar";
let wsTimer = null;

/* Sends the face that is no longer showing back to the holder. */
function wsSettle() {
    clearTimeout(wsTimer);
    const hiddenFace = $("wsFlip").classList.contains("flipped") ? $("wsFaceA") : $("wsFaceB");
    while (hiddenFace.firstElementChild) $("wsHolder").append(hiddenFace.firstElementChild);
    hiddenFace.classList.add("collapsed");
}

export function showWorkspaceView(view) {
    if (view === wsView) return;
    wsSettle();   // finish any turn still under way
    const flip = $("wsFlip");
    const nextFace = flip.classList.contains("flipped") ? $("wsFaceA") : $("wsFaceB");
    nextFace.append($(WS_VIEW_IDS[view]));
    nextFace.classList.remove("collapsed");
    flip.classList.toggle("flipped");
    wsView = view;
    $("wsCard")?.classList.toggle("tier-solid-lit", view === "calendar");   // the Calendar is the lit stage; the other views keep the plain card
    if (view === "categories") showCategories();   // a clean list each time the page is opened
    if (view === "import") showImport();   // a clean page each time
    if (view === "notes") loadNotes().catch(e => toastError(e.message));
    if (view === "networth") renderNetWorth();   // the graph is as wide as its panel, which is only known once it is on show
    for (const tab of document.querySelectorAll(".ws-tab")) {
        const on = tab.dataset.view === (view === "level" ? "accounts" : view);   // a level belongs to the Accounts button
        tab.classList.toggle("active", on);
        tab.setAttribute("aria-pressed", String(on));
    }
    moveTabIndicator();
    $("wsRange").classList.toggle("hidden", WS_NO_RANGE.has(view));   // Stats has its own period, the others are not scoped by dates
    document.querySelector("#wsRange .cal-add-wrap").classList.toggle("hidden", WS_NO_ADD.has(view));
    // Notes and Reminders have no tab: they are in the sidebar's Organiser group, where the one on show is pressed
    for (const item of document.querySelectorAll(".menu-view")) item.setAttribute("aria-pressed", String(item.dataset.view === view));
    wsTimer = setTimeout(wsSettle, FLIP_MS);
}

/* The sliding pill under the tab that is on show (css/workspace.css, .ws-tab-indicator). It is measured from the active tab, so it
   follows wrapping, the sidebar opening or folding and a font that arrives late (a ResizeObserver on the row). With no tab on show
   (Notes, Reminders, Categories...) it fades out where it was, so the next tab it lands on slides in from there. */
function moveTabIndicator() {
    const row = document.querySelector(".ws-tabs"), pill = row && row.querySelector(".ws-tab-indicator");
    if (!pill) return;
    const tab = row.querySelector(".ws-tab.active");
    pill.classList.toggle("off", !tab);
    if (!tab || tab.offsetWidth === undefined) return;
    pill.style.width = tab.offsetWidth + "px";
    pill.style.height = tab.offsetHeight + "px";
    pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
    if (tab.offsetWidth > 0 && !pill.classList.contains("ready")) requestAnimationFrame?.(() => pill.classList.add("ready"));   // the first placing does not slide in from the corner
}

function initTabIndicator() {
    const row = document.querySelector(".ws-tabs");
    if (!row || row.querySelector(".ws-tab-indicator")) return;
    row.classList.add("has-indicator");
    row.prepend(el("span", { className: "ws-tab-indicator" }));
    moveTabIndicator();
    if (typeof ResizeObserver === "function") new ResizeObserver(moveTabIndicator).observe(row);
}

export function initWorkspace() {
    initTabIndicator();
    $("levelBack").addEventListener("click", () => showWorkspaceView("accounts"));
    for (const tab of [...document.querySelectorAll(".ws-tab"), ...document.querySelectorAll(".menu-view")]) {
        tab.addEventListener("click", () => showWorkspaceView(tab.dataset.view));
    }
}
