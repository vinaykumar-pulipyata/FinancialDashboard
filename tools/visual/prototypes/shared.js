/* Prototype-only DOM changes (run in the page by prototype.mjs; the application files are never touched).
   They do what the real implementation would do in markup: swap emoji for sprite icons, put the title/nav and the In/Out/Net figures into
   one band, give each Coming up panel an icon tile. Idempotent: running it twice changes nothing more. */
(() => {
    if (document.documentElement.dataset.protoDom) return;
    document.documentElement.dataset.protoDom = "1";
    const icon = name => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "icon p-icon"); s.setAttribute("width", "18"); s.setAttribute("height", "18");
        s.setAttribute("aria-hidden", "true"); const u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + name); s.append(u); return s; };
    const TAB_ICONS = { calendar: "calendar", transactions: "receipt", budgets: "target", insights: "lightbulb", stats: "bar-chart", accounts: "wallet", networth: "trending-up" };
    // 1. view tabs: sprite icon instead of the emoji
    document.querySelectorAll(".ws-tab").forEach(tab => {
        const name = TAB_ICONS[tab.dataset.view]; if (!name || tab.querySelector(".p-icon")) return;
        const first = tab.firstChild; if (first && first.nodeType === 3) first.nodeValue = first.nodeValue.replace(/^[\s\p{Extended_Pictographic}️]+/u, "");
        const label = document.createElement("span"); label.className = "p-label"; label.append(...tab.childNodes);
        tab.append(icon(name), label);
    });
    // 1b. a warning sign left in a tab label (Budgets when a limit is close) becomes the alert icon
    document.querySelectorAll(".ws-tab").forEach(tab => {
        const label = tab.querySelector(".p-label"); if (!label || tab.querySelector(".p-alert")) return;
        const m = label.textContent.match(/\s*[\p{Extended_Pictographic}️]+\s*$/u); if (!m) return;
        label.textContent = label.textContent.slice(0, label.textContent.length - m[0].length);
        const a = icon("alert"); a.classList.add("p-alert"); a.setAttribute("width", "15"); a.setAttribute("height", "15"); tab.append(a);
    });
    // 2. the Calendar title
    const title = document.querySelector("#calendarView .section-title");
    if (title && !title.querySelector(".p-icon")) { title.firstChild.nodeValue = title.firstChild.nodeValue.replace(/^[\s\p{Extended_Pictographic}️]+/u, ""); title.prepend(icon("calendar")); }
    // 3. the bell and notes marks on the days
    document.querySelectorAll(".cal-remind").forEach(m => { m.textContent = ""; m.append(icon("bell")); m.firstChild.setAttribute("width", "13"); m.firstChild.setAttribute("height", "13"); });
    document.querySelectorAll(".cal-note").forEach(m => { m.textContent = ""; m.append(icon("notebook")); m.firstChild.setAttribute("width", "13"); m.firstChild.setAttribute("height", "13"); });
    // 4. one icon tile in each Coming up compartment
    const DOCK_ICONS = { bills: "receipt", reminders: "bell", recurring: "repeat", budgets: "target", done: "check-circle" };
    document.querySelectorAll(".reminder-panel").forEach(panel => {
        const key = [...panel.classList].map(c => c.replace("reminder-panel-", "")).find(c => DOCK_ICONS[c]);
        const head = panel.querySelector(".reminder-head"); if (!head || head.querySelector(".p-tile")) return;
        const tile = document.createElement("span"); tile.className = "p-tile"; tile.append(icon(DOCK_ICONS[key] || "bell"));
        const count = head.querySelector(".reminder-count"); const text = document.createElement("span"); text.className = "p-head-text";
        [...head.childNodes].filter(n => n !== count).forEach(n => text.append(n));
        head.prepend(tile, text);
    });
    // 4b. the rail: an icon tile in front of each menu group
    const GROUP_ICONS = { organiser: "notebook", categories: "tag", themes: "palette", data: "database", account: "shield-check", about: "info" };
    document.querySelectorAll(".menu-group-toggle").forEach(btn => {
        if (btn.querySelector(".p-tile")) return;
        const key = (btn.textContent || "").replace(/[^a-z]/gi, "").toLowerCase();
        const tile = document.createElement("span"); tile.className = "p-tile p-tile-rail"; tile.append(icon(GROUP_ICONS[key] || "circle-dashed"));
        btn.prepend(tile);
    });
    // 4c. Coming up rows: the app's own leading emoji marker becomes a sprite icon (only bills, recurring and budgets rows carry one)
    const ROW_ICON = { "💳": "credit-card", "🔁": "repeat", "🎯": "target", "📦": "receipt", "🏠": "home", "🚗": "car", "💎": "gem", "🏦": "landmark", "💰": "banknote" };
    const PANEL_DEFAULT = { bills: "receipt", recurring: "repeat", budgets: "target" };
    document.querySelectorAll(".reminder-panel").forEach(panel => {
        const key = [...panel.classList].map(c => c.replace("reminder-panel-", "")).find(c => PANEL_DEFAULT[c]);
        if (!key) return;
        panel.querySelectorAll(".ri-main").forEach(main => {
            if (main.querySelector(".p-icon")) return;
            const first = main.firstChild; if (!first || first.nodeType !== 3) return;
            const m = first.nodeValue.match(/^([\s]*)(\p{Extended_Pictographic}[️]?)\s*/u); if (!m) return;
            first.nodeValue = first.nodeValue.slice(m[0].length);
            const ic = icon(ROW_ICON[m[2].replace("️", "")] || PANEL_DEFAULT[key]); ic.setAttribute("width", "15"); ic.setAttribute("height", "15"); ic.classList.add("p-row-icon");
            main.prepend(ic);
        });
    });
    // 4d. the full text of anything that may be cut short is its tooltip
    document.querySelectorAll(".cal-amt, .cal-chip, .cal-due, .ri-main, .ri-detail").forEach(n => { if (!n.title) n.title = (n.textContent || "").trim(); });
    // 5. the month band: title + month arrows on the left, In / Out / Net on the right
    const head = document.querySelector("#calendarView .panel-head"), totals = document.getElementById("calTotals");
    if (head && totals && !document.querySelector(".proto-band")) {
        const band = document.createElement("div"); band.className = "proto-band";
        const left = document.createElement("div"); left.className = "proto-band-left";
        const modes = document.getElementById("calModes");
        head.before(band); left.append(head); if (modes) left.append(modes); band.append(left, totals);
    }
})();
