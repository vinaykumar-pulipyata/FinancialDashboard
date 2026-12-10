/* R2 only: marks every row after the third in a Coming up compartment as collapsible and adds the "Show all (N)" button. Prototype only. */
(() => {
    document.querySelectorAll(".reminder-panel").forEach(panel => {
        if (panel.querySelector(".p-more")) return;
        const rows = [...panel.children].filter(c => !c.classList.contains("reminder-head"));
        if (rows.length <= 3) return;
        rows.slice(3).forEach(r => r.classList.add("p-collapsed"));
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "p-more";
        const label = () => panel.classList.contains("p-expanded") ? "Show fewer" : `Show all ${rows.length}`;
        btn.textContent = label();
        btn.addEventListener("click", () => { panel.classList.toggle("p-expanded"); btn.textContent = label(); });
        panel.append(btn);
    });
    document.querySelectorAll(".ws-tab").forEach(t => { const l = t.querySelector(".p-label"); if (l && !t.title) t.title = l.textContent.trim(); });
})();
