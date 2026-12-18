/* A failed start says so where the eye already is: a red alert under the title, with the cause and a way to try again. Nothing here changes
   data. The page is reloaded because every start-up step has already run once, and a reload is the one clean way to run them again. */
import { $, el } from "./util.js";

export function showStartFailure(e) {
    const retry = el("button", { className: "btn", type: "button", textContent: "Try again" });
    retry.addEventListener("click", () => location.reload());
    const alert = el("div", { className: "backup-banner error start-failure" },
        el("span", { className: "backup-banner-text" }, el("strong", { textContent: "The dashboard could not load. " }), `${String(e.message).replace(/[.!?\s]+$/, "")}. Check that the app is still running, then try again.`), retry);
    alert.setAttribute("role", "alert");   // as an attribute: the role property is not in every browser
    $("backupBanner").before(alert);
    $("main").hidden = true;   // the calendar, the tabs and the + cannot work without the data: hiding them keeps the alert from sitting above what looks like an empty month
}
