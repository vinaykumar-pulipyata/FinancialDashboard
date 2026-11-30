import { api } from "../core/util.js";
import { clientLog } from "../core/client-log.js";

/* Shows which version of the app this is, top right of the header (GET /api/version). A failure leaves the corner empty. */
export async function initAppVersion() {
    const box = document.getElementById("appVersion");
    try {
        const info = await api("/api/version");
        if (info && info.version) box.textContent = "v" + String(info.version).replace(/^v/, "");
    } catch (e) {
        clientLog("WARN", "version.load-failed", "");
    }
}
