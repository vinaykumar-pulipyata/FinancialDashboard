import { api } from "../core/util.js";
import { clientLog } from "../core/client-log.js";

/* Menu > About: pointing at it opens its two items, which say which version this is and, on a line of its own, the day it was
   published (GET /api/version). The second stays hidden when the build has no date. */
export async function initAppVersion() {
    const button = document.getElementById("aboutButton");
    const label = document.getElementById("aboutText");
    const dateButton = document.getElementById("aboutPublishedButton");
    const dateLabel = document.getElementById("aboutPublished");
    try {
        const info = await api("/api/version");
        if (!info || !info.version) return;
        const text = "Version " + String(info.version).replace(/^v/, "");
        label.textContent = text;
        button.title = text;
        const day = info.published ? new Date(info.published + "T12:00:00") : null;
        if (day && !isNaN(day)) {
            const published = "Published " + day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
            dateLabel.textContent = published;
            dateButton.title = published;
            dateButton.hidden = false;
        }
    } catch (e) {
        clientLog("WARN", "version.load-failed", "");
    }
}
