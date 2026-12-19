// The story site's behaviour. A classic script on purpose (no modules, no build), so the page also opens straight from the folder.
// Nothing here is needed to read the page: without it every card shows its details and every chapter keeps its own colours.
(() => {
"use strict";
document.documentElement.classList.add("js");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const playClip = v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };

// ---- blocks come in as they scroll into view (a short fade and lift; nothing hides for reduced motion)
(() => {
    const blocks = $$(".pains li, .principles li, .xstage, .xlist, .notes > div, .turn, .step-body, .scatter, .run-grid figure");
    blocks.forEach(b => { b.classList.add("reveal"); });
    $$(".principles").forEach(list => [...list.children].forEach((c, i) => c.style.transitionDelay = Math.min(i, 5) * 45 + "ms"));   // (not the six-word deck: a delay on its panels would hold each one back by a different amount)
    if (!("IntersectionObserver" in window)) { blocks.forEach(b => b.classList.add("in")); return; }
    const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    blocks.forEach(b => seen.observe(b));
})();

// ---- the header wears the theme of the chapter under it; the progress line and the chapter links follow the scroll
(() => {
    const header = $(".top"), bar = $(".progress span"), links = $$(".top nav a"), scenes = $$("section[data-theme], footer[data-theme]"), meta = $('meta[name="theme-color"]');
    let queued = false;
    const update = () => {
        queued = false;
        const y = header.offsetHeight + 16;   // a little below the header, so a chapter reached by its link (its top sits at the scroll padding) counts as the current one
        const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;   // the footer never reaches the top, so the bottom of the page counts as it
        const here = (atEnd && scenes[scenes.length - 1]) || scenes.find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }) || scenes[0];
        if (header.dataset.theme !== here.dataset.theme) { header.dataset.theme = here.dataset.theme; meta.content = getComputedStyle(header).getPropertyValue("--bg").trim(); }
        const id = here.id;
        // Features and Design Direction share the See it work chapter: Design Direction is current while the carousel shows the Look and feel group
        const chip = $('.rg[aria-pressed="true"]'), group = chip ? chip.dataset.group : "";
        links.forEach(a => { if (!a.closest(".nav-links")) return; const jump = a.dataset.jump; const on = jump ? id === "tour" && group === jump : a.getAttribute("href") === "#" + id && !(id === "tour" && group === "look"); a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
        const max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update); document.addEventListener("rolo:group", update); update();
})();

// ---- the phone menu: full screen, the page behind it is inert, Tab stays inside, Escape closes and gives focus back
(() => {
    const bar = $(".top"), button = $(".menu-btn", bar), label = $(".menu-label", button), links = $$("nav a", bar), main = $("#main");
    const set = open => {
        bar.classList.toggle("open", open); document.body.classList.toggle("menu-open", open); main.inert = open; $(".foot").inert = open;
        button.setAttribute("aria-expanded", String(open)); label.textContent = open ? "Close" : "Menu";
        if (open) links[0].focus();
    };
    button.addEventListener("click", () => set(!bar.classList.contains("open")));
    links.forEach(a => a.addEventListener("click", () => set(false)));
    document.addEventListener("keydown", e => {
        if (!bar.classList.contains("open")) return;
        if (e.key === "Escape") { set(false); button.focus(); return; }
        if (e.key !== "Tab") return;
        const ring = [button, ...links], at = ring.indexOf(document.activeElement);
        if (e.shiftKey && at <= 0) { e.preventDefault(); ring[ring.length - 1].focus(); }
        else if (!e.shiftKey && at === ring.length - 1) { e.preventDefault(); ring[0].focus(); }
    });
    matchMedia("(min-width: 1101px)").addEventListener("change", e => { if (e.matches) set(false); });
})();

// ---- the hero clip plays by itself while it is on screen (not for reduced motion, which keeps the still)
(() => {
    const shot = $(".hero-shot"), video = $("video", shot);
    video.autoplay = false; if (reduced.matches) return;
    if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) playClip(video); else video.pause(); })).observe(shot);
    else playClip(video);
})();

// ---- chapter 1 turns into chapter 2: the six scattered windows fold into the one real dashboard when the closing line comes into view
(() => {
    const box = $(".scatter"), turn = $(".turn"), minis = $$(".mini:not(.final)", box), final = $(".final", box);
    let merged = false;
    const fold = () => {
        const b = box.getBoundingClientRect(), t = final.getBoundingClientRect(), tx = t.left - b.left + t.width / 2, ty = t.top - b.top + t.height / 2;
        minis.forEach((m, i) => {
            const r = m.getBoundingClientRect(), cx = r.left - b.left + r.width / 2, cy = r.top - b.top + r.height / 2, s = Math.min(1, (t.width * .86) / r.width);
            m.style.transformOrigin = "50% 50%";
            m.style.transform = merged ? `translate(${tx - cx + (i - 2.5) * 6}px, ${ty - cy + (i - 2.5) * -5}px) scale(${s})` : "";
        });
    };
    const set = on => { if (merged === on) return; if (on) { fold(); merged = true; fold(); } else { merged = false; minis.forEach(m => { m.style.transform = ""; }); } box.classList.toggle("is-merged", on); };
    if (!("IntersectionObserver" in window)) { set(true); return; }
    new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(true); else if (e.boundingClientRect.top > 0) set(false); }), { threshold: 0.6 }).observe(turn);
    addEventListener("resize", () => { if (merged) { merged = false; set(true); } });
})();

// ---- copy buttons on the command blocks: always the complete real command from the page text (never a typed fragment); fx.js adds the icon and the confirmation
(() => {
    const label = b => $(".lbl", b) || b;
    $$(".code").forEach(box => {
        const button = $(".copy-btn", box), code = $("code", box);
        button.setAttribute("aria-label", "Copy the command");
        let timer = 0;
        const say = (text, done) => { label(button).textContent = text; button.classList.toggle("done", done); clearTimeout(timer); timer = setTimeout(() => { label(button).textContent = "Copy"; button.classList.remove("done"); }, 1800); };
        button.addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(code.textContent.trim()); say("Copied", true); }
            catch { const range = document.createRange(); range.selectNodeContents(code); getSelection().removeAllRanges(); getSelection().addRange(range); say("Press Ctrl+C", false); }
        });
    });
})();

// ---- Set it up: the tab for your system is chosen for you; arrow keys move between the three
(() => {
    const tabs = $$('.os-tabs [role="tab"]'), panels = tabs.map(t => document.getElementById(t.getAttribute("aria-controls")));
    const show = (tab, focus) => {
        tabs.forEach((t, i) => { const on = t === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; panels[i].hidden = !on; });
        if (focus) tab.focus();
    };
    const guess = /Win/i.test(navigator.platform || navigator.userAgent) ? "win" : /Linux|X11/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? "linux" : "mac";
    show(tabs.find(t => t.dataset.os === guess) || tabs[0]);
    tabs.forEach((t, i) => {
        t.addEventListener("click", () => show(t));
        t.addEventListener("keydown", e => {
            const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
            if (next !== undefined) { e.preventDefault(); show(tabs[(next + tabs.length) % tabs.length], true); }
        });
    });
})();

// ---- the drifting effects behind each chapter: snowflakes, a comet shower, embers. Only chapters on screen draw; none for reduced motion.
(() => {
    if (reduced.matches) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5), rnd = (a, b) => a + Math.random() * (b - a);
    const makers = {
        snow: (w, h) => ({ x: rnd(0, w), y: rnd(0, h), r: rnd(1, 3), v: rnd(.22, .7), ph: rnd(0, 6.28), sw: rnd(.2, .5) }),
        night: (w, h) => ({ x: rnd(0, w * 1.3), y: rnd(-h, h), vx: rnd(-4, -2.2), vy: rnd(2, 3.4), len: rnd(70, 160), a: rnd(.3, .7) }),
        fire: (w, h) => ({ x: rnd(0, w), y: rnd(0, h), r: rnd(1.2, 3), v: rnd(.3, .95), ph: rnd(0, 6.28), hot: Math.random() < .3 }),
    };
    const step = {
        snow(p, dt, w, h, t) { p.y += p.v * dt; p.x += Math.sin(t / 900 + p.ph) * p.sw * dt; if (p.y > h + 6) { p.y = -6; p.x = rnd(0, w); } },
        night(p, dt, w, h) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > h + 40 || p.x < -p.len) { p.x = rnd(w * .2, w * 1.3); p.y = rnd(-h * .6, -20); } },
        fire(p, dt, w, h, t) { p.y -= p.v * dt; p.x += Math.sin(t / 700 + p.ph) * .35 * dt; if (p.y < -8) { p.y = h + 8; p.x = rnd(0, w); } },
    };
    const draw = {
        snow(c, p, rgb) { c.fillStyle = `rgba(${rgb}, ${Math.min(.5, .1 + p.r * .1)})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill(); },
        night(c, p, rgb) { const m = Math.hypot(p.vx, p.vy), tx = p.x - p.vx / m * p.len, ty = p.y - p.vy / m * p.len, g = c.createLinearGradient(p.x, p.y, tx, ty);
            g.addColorStop(0, `rgba(${rgb}, ${p.a})`); g.addColorStop(1, `rgba(${rgb}, 0)`); c.strokeStyle = g; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(tx, ty); c.stroke(); },
        fire(c, p, rgb, t) { const f = .55 + .45 * Math.sin(t / 160 + p.ph); c.fillStyle = p.hot ? `rgba(255, 190, 70, ${.6 * f})` : `rgba(${rgb}, ${.5 * f})`; c.beginPath(); c.arc(p.x, p.y, p.r * (.7 + .3 * f), 0, 6.283); c.fill(); },
    };
    const scenes = $$(".scene").filter(s => $(".fx", s)).map(el => { const canvas = $(".fx", el); return { el, canvas, ctx: canvas.getContext("2d"), theme: el.dataset.theme, parts: [], visible: false, w: 0, h: 0, rgb: "" }; });
    const resize = s => {
        const r = s.el.getBoundingClientRect(); s.w = Math.max(1, r.width); s.h = Math.max(1, r.height);
        s.canvas.width = Math.round(s.w * dpr); s.canvas.height = Math.round(s.h * dpr); s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        s.rgb = getComputedStyle(s.el).getPropertyValue("--fx").trim() || "255, 255, 255";
        const n = Math.round(Math.min(s.theme === "night" ? 10 : 56, s.w * s.h / (s.theme === "night" ? 110000 : 28000)));
        s.parts = Array.from({ length: Math.max(5, n) }, () => makers[s.theme](s.w, s.h));
    };
    const ro = new ResizeObserver(es => es.forEach(e => resize(scenes.find(s => s.el === e.target))));
    const io = new IntersectionObserver(es => es.forEach(e => { scenes.find(s => s.el === e.target).visible = e.isIntersecting; }));
    scenes.forEach(s => { ro.observe(s.el); io.observe(s.el); });
    let last = performance.now();
    const loop = now => {
        const dt = Math.min(3, (now - last) / 16.7); last = now;
        if (!document.hidden) for (const s of scenes) {
            if (!s.visible) continue;
            s.ctx.clearRect(0, 0, s.w, s.h);
            for (const p of s.parts) { step[s.theme](p, dt, s.w, s.h, now); draw[s.theme](s.ctx, p, s.rgb, now); }
        }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
})();
})();
