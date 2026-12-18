/* The address bar follows the view: #/budgets, #/networth and so on, so the browser's Back and Forward move between views, a reload keeps the
   place, and a view can be bookmarked. An open level is #/accounts/level; going back from it shows the level tiles. Calendar is the page with
   no hash. Where there is no history to write to (a test page, an old browser) nothing here does anything. */

const URL_VIEWS = new Set(["calendar", "transactions", "budgets", "insights", "stats", "accounts", "networth", "notes", "reminders", "categories", "import"]);

export const canUseUrl = () => typeof history !== "undefined" && typeof history.pushState === "function" && typeof location !== "undefined";
const urlOfView = view => view === "level" ? "#/accounts/level" : "#/" + view;

/* The view the address names; Calendar when it names none (or one that does not exist). */
export function viewOfUrl() {
    const v = location.hash.replace(/^#\/?/, "").split("/")[0];
    return URL_VIEWS.has(v) ? v : "calendar";
}

/* A new history entry for the view, unless the address already says it. */
export function recordViewInUrl(view) {
    if (!canUseUrl()) return;
    const want = urlOfView(view);
    if (location.hash !== want && !(view === "calendar" && location.hash === "")) history.pushState(null, "", want);
}
