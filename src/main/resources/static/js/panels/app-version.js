import { api } from "../core/util.js";
import { clientLog } from "../core/client-log.js";

/* Menu > About: pointing at it opens its item, which says which version this is and the day it was published (GET /api/version). */
export async function initAppVersion() {
    const button = document.getElementById("aboutButton");
    const label = document.getElementById("aboutText");
    try {
        const info = await api("/api/version");
        if (!info || !info.version) return;
        const day = info.published ? new Date(info.published + "T12:00:00") : null;
        const published = day && !isNaN(day) ? day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
        const text = "Version " + String(info.version).replace(/^v/, "") + (published ? " · published " + published : "");
        label.textContent = text;
        button.title = text;
    } catch (e) {
        clientLog("WARN", "version.load-failed", "");
    }
}
