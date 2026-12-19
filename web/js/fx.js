// The creative layer of the story site: the 3D clip carousel, floating hero panels, the pixel storm, the net worth rise, the terminal,
// kinetic type, magnetic buttons, the gliding nav line and the chapter entrances. A classic script, no libraries, after site.js.
// Every block is independent and guarded: if one throws, the others still run, and the page reads fully without any of them.
// Rules kept throughout: no always-on loops (a frame is drawn only while something moves or is on screen), passive listeners,
// nothing runs for hidden tabs or off-screen sections, and prefers-reduced-motion gets the finished state with no movement.
(() => {
"use strict";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const playClip = v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
const safe = (name, fn) => { try { fn(); } catch (e) { console.error("fx:" + name, e); } };
// one observer helper: calls on(visible) whenever the element crosses the threshold
const watch = (el, on, threshold = 0) => { if (!("IntersectionObserver" in window)) { on(true); return null; } const io = new IntersectionObserver(es => es.forEach(e => on(e.isIntersecting)), { threshold }); io.observe(el); return io; };

// =====================================================================================================================
// 17.1  the Rolodex carousel: all 14 real clips on a drum. One clip plays, only while the drum is on screen.
// =====================================================================================================================
safe("rolodex", () => {
    const root = $("[data-rolo]"); if (!root) return;
    const vp = $(".rolo-viewport", root), ring = $(".rolo-ring", root), cards = $$(".rc", ring), n = cards.length;
    const vids = cards.map(c => $("video", c)), chips = $$(".rg", root), ticks = $$(".rt-g i", root), panels = $$(".xpanel");
    const cur = $(".rolo-cur", root), name = $(".rolo-name", root), count = $(".rolo-count", root);
    const prev = $(".rolo-prev", root), next = $(".rolo-next", root);
    root.classList.add("is-live");
    vids.forEach(v => { v.loop = false; v.muted = true; });
    const titles = cards.map(c => $(".rc-title", c).textContent);
    let pos = 0, target = 0, active = -1, raf = 0, last = 0, inView = false, userPaused = reduced.matches, auto = !reduced.matches, fallback = 0, advance = 0;
    let cw = 640, flat = false, drag = null, moved = false;

    const geometry = () => {
        cw = cards[0].offsetWidth || 640; flat = matchMedia("(max-width: 760px)").matches;
        root.classList.toggle("is-flat", flat);
    };
    const wrap = d => mod(d + n / 2, n) - n / 2;                      // signed distance around the drum
    const stepPx = () => flat ? cw * .9 : cw * .64;
    const layout = () => {
        const theta = .43, R = cw * 1.45, lim = flat ? 1.7 : 2.55;
        for (let i = 0; i < n; i++) {
            const c = cards[i], d = wrap(i - pos), ad = Math.abs(d);
            if (ad > lim) { if (!c._off) { c._off = true; c.classList.add("off"); } continue; }
            if (c._off) { c._off = false; c.classList.remove("off"); }
            let t;
            if (flat) t = `translate3d(${(d * cw * .9).toFixed(1)}px,0,0) scale(${(1 - Math.min(ad, 1.6) * .09).toFixed(3)})`;
            else { const a = d * theta; t = `translate3d(${(R * Math.sin(a)).toFixed(1)}px,0,${(R * (Math.cos(a) - 1)).toFixed(1)}px) rotateY(${(-a).toFixed(4)}rad)`; }
            c.style.transform = t;
            c.style.zIndex = String(100 - Math.round(ad * 10));
            c.style.setProperty("--act", Math.max(0, 1 - ad).toFixed(3));
            c.style.opacity = ad > lim - .7 ? Math.max(0, (lim - ad) / .7).toFixed(3) : "1";
        }
        const idx = mod(Math.round(pos), n); if (idx !== active) setActive(idx);
    };
    const frame = now => {
        raf = 0; if (drag) return;
        const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
        pos += (target - pos) * (1 - Math.exp(-dt * 8.5));
        if (Math.abs(target - pos) < .0015) pos = target; else raf = requestAnimationFrame(frame);
        layout();
    };
    const go = t => { target = t; if (reduced.matches) { pos = target; layout(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stopAuto = () => { if (!auto) return; auto = false; clearTimeout(advance); clearTimeout(fallback); paintButtons(); };
    const paintButtons = () => { count.setAttribute("aria-live", auto ? "off" : "polite"); };   // announce changes only once it is no longer turning by itself
    const syncVideos = () => {
        vids.forEach((v, i) => { if (i !== active && !v.paused) v.pause(); });
        const v = vids[active]; if (!v) return;
        const want = inView && !document.hidden && !userPaused && !drag;
        if (want) { if (v.paused) playClip(v); } else v.pause();
        clearTimeout(fallback);
        if (want && auto) fallback = setTimeout(() => { if (auto) goNext(); }, 16000);
    };
    const setActive = idx => {
        const old = active; active = idx;
        cards.forEach((c, i) => { const on = i === idx; c.classList.toggle("is-active", on); c.setAttribute("aria-hidden", String(!on)); });
        const group = cards[idx].dataset.group;
        chips.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.group === group)));
        ticks.forEach((t, i) => { t.classList.toggle("on", i === idx); t.classList.toggle("seen", i < idx && false); if (i !== idx) t.style.removeProperty("--p"); });
        $$(".rt-g", root).forEach(g => g.classList.toggle("on", g.dataset.group === group));
        document.dispatchEvent(new Event("rolo:group"));   // the header follows the group (Design Direction is current on Look and feel)
        panels.forEach(p => { p.hidden = p.dataset.group !== group; });
        cur.textContent = String(idx + 1).padStart(2, "0"); name.textContent = titles[idx];
        if (old >= 0 && vids[old]) { vids[old].pause(); }
        if (vids[idx]) vids[idx].currentTime = 0;
        syncVideos();
    };
    const goNext = () => go(Math.round(target) + 1);
    const goPrev = () => go(Math.round(target) - 1);
    const jump = i => go(Math.round(target) + wrap(i - Math.round(target)));

    // clips: advance when one finishes (auto), otherwise run again; progress shows on the tick and under the clip
    vids.forEach((v, i) => {
        v.addEventListener("ended", () => { if (i !== active) return; if (auto && inView) { clearTimeout(advance); advance = setTimeout(() => { if (auto) goNext(); }, 500); } else { v.currentTime = 0; if (!userPaused && inView) playClip(v); } });
        v.addEventListener("timeupdate", () => { if (i !== active || !v.duration) return; const p = (v.currentTime / v.duration).toFixed(3); ticks[i].style.setProperty("--p", p); cards[i].style.setProperty("--p", p); });
    });

    // dragging, swiping, clicking a side card
    vp.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        drag = { x: e.clientX, y: e.clientY, pos, id: e.pointerId, t: performance.now(), vx: 0, lx: e.clientX, lt: performance.now() }; moved = false;
    });
    vp.addEventListener("pointermove", e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        if (!moved && Math.abs(dx) > 7) { moved = true; stopAuto(); try { vp.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer has nothing to capture */ } vp.classList.add("dragging"); cancelAnimationFrame(raf); raf = 0; vids[active].pause(); }
        if (!moved) return;
        const now = performance.now(), dt = now - drag.lt; if (dt > 0) { drag.vx = .7 * drag.vx + .3 * ((e.clientX - drag.lx) / dt); drag.lx = e.clientX; drag.lt = now; }
        pos = drag.pos - dx / stepPx(); layout();
    });
    const release = e => {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const d = drag; drag = null; vp.classList.remove("dragging");
        if (moved) { go(Math.round(clamp(pos - d.vx / stepPx() * 200, pos - 3, pos + 3))); syncVideos(); }
        else if (e && e.type === "pointerup") { const c = e.target.closest(".rc"); if (c && !c.classList.contains("is-active")) { stopAuto(); jump(Number(c.dataset.i)); } }
    };
    vp.addEventListener("pointerup", release); vp.addEventListener("pointercancel", release);
    vp.addEventListener("dragstart", e => e.preventDefault());
    vp.addEventListener("keydown", e => {
        const to = { ArrowRight: () => goNext(), ArrowLeft: () => goPrev(), Home: () => jump(0), End: () => jump(n - 1) }[e.key];
        if (to) { e.preventDefault(); stopAuto(); to(); }
    });
    prev.addEventListener("click", () => { stopAuto(); goPrev(); });
    next.addEventListener("click", () => { stopAuto(); goNext(); });
    chips.forEach(b => b.addEventListener("click", () => { stopAuto(); jump(Number(b.dataset.first)); }));

    watch(vp, v => { inView = v; syncVideos(); }, .35);
    document.addEventListener("visibilitychange", syncVideos);
    new ResizeObserver(() => { geometry(); layout(); }).observe(vp);
    geometry(); paintButtons(); layout();
});

// =====================================================================================================================
// 17.3  hero: the real screenshots float on their own depth layers and lean toward the pointer
// =====================================================================================================================
safe("hero-depth", () => {
    const hero = $(".hero"), stage = $(".stage", hero); if (!stage) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const layers = [[$(".win-b"), 10], [$(".win-a"), 18], [$(".win-c"), 30], [$(".win-d"), 40]].filter(l => l[0]);
    if (reduced.matches) return;
    stage.classList.add("is-float");
    let off = false, seen = true;
    const sync = () => stage.classList.toggle("is-still", off || !seen);
    watch(hero, v => { seen = v; sync(); }, .05);
    if (!finePointer.matches) return;
    const paint = () => {
        raf = 0; x += (tx - x) * .09; y += (ty - y) * .09;
        for (const [el, depth] of layers) el.style.transform = `translate3d(${(x * depth).toFixed(2)}px, ${(y * depth * .7).toFixed(2)}px, 0)`;
        if (Math.abs(tx - x) > .003 || Math.abs(ty - y) > .003) raf = requestAnimationFrame(paint);
    };
    const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(paint); };
    hero.addEventListener("pointermove", e => { if (off) return; const r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2; kick(); }, { passive: true });
    hero.addEventListener("pointerleave", () => { tx = ty = 0; kick(); }, { passive: true });
});

// =====================================================================================================================
// 17.2  pixel storm: a few hundred square pixels start as six loose fragments and gather, as the section scrolls up, into one dashboard
// =====================================================================================================================
safe("storm", () => {
    const fig = $("[data-storm]"); if (!fig) return;
    const shot = $(".storm-shot", fig), cv = $(".storm-cv", fig), ctx = cv.getContext("2d"), section = fig.closest(".scene");
    const rnd = (a, b) => a + Math.random() * (b - a);
    let W = 0, H = 0, dpr = 1, pts2 = [], p = reduced.matches ? 1 : 0, visible = false, queued = false, mx = -999, my = -999, cols = [];
    const parse = s => { const m = /#?([0-9a-f]{6})/i.exec(s.trim()); if (!m) return "27, 90, 166"; const v = parseInt(m[1], 16); return `${v >> 16}, ${(v >> 8) & 255}, ${v & 255}`; };
    // The pixels trace the real Accounts screenshot (1440 x 800): sidebar, title, tabs, the time slider and the seven coloured level cards,
    // each with its label, name, figure, count, change badge and sparkline. Positions are fractions of that picture.
    const ASPECT = 1440 / 800, FRAME = .6;   // the picture takes this share of the width (all of it on a phone)
    const build = () => {
        const small = W < 640, gap = small ? 7 : 6, cap = small ? 700 : 2300;
        const fw = Math.min(W * (small ? .94 : FRAME), (H - 14) * ASPECT), fh = fw / ASPECT, fx = (W - fw) / 2, fy = (H - fh) / 2;
        shot.style.cssText = `left:${fx}px;top:${fy}px;width:${fw}px;height:${fh}px`;
        const S = 0, T = 1, G = 2, RED = 3, GRN = 4, PUR = 5, AMB = 6, TEAL = 7;   // structure, strong figures, text strokes, then the card colours
        const out = []; const P = (x, y, c) => out.push({ tx: fx + x * fw, ty: fy + y * fh, c });
        const line = (x1, y1, x2, y2, c) => { const len = Math.hypot((x2 - x1) * fw, (y2 - y1) * fh), k = Math.max(1, Math.round(len / gap)); for (let i = 0; i <= k; i++) P(x1 + (x2 - x1) * i / k, y1 + (y2 - y1) * i / k, c); };
        const box = (x, y, w, h, c) => { line(x, y, x + w, y, c); line(x + w, y, x + w, y + h, c); line(x + w, y + h, x, y + h, c); line(x, y + h, x, y, c); };
        const fill = (x, y, w, h, c, d) => { const nx = Math.max(1, Math.round(w * fw / gap)), ny = Math.max(1, Math.round(h * fh / gap)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) if (Math.random() < d) P(x + w * i / nx, y + h * j / ny, c); };
        const dot = (cx, cy, r, c) => { const ra = r * fh / fw; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P(cx + Math.cos(a) * ra, cy + Math.sin(a) * r, c); } };
        // the frame and the sidebar
        box(0, 0, 1, 1, S); line(.155, 0, .155, 1, S);
        box(.006, .025, .027, .047, S);
        [.111, .168, .224, .28, .336, .393].forEach(y => { box(.014, y - .017, .02, .034, S); line(.04, y, .105, y, G); });
        // the title, its subtitle and rule
        fill(.181, .055, .383, .034, T, .42); line(.577, .082, .735, .082, G); line(.181, .111, .58, .111, S);
        // the tab row, Accounts being the lit tab
        box(.18, .14, .795, .054, S);
        [[.21, .045], [.298, .057], [.383, .047], [.475, .096], [.6, .036], [.76, .05]].forEach(([x, w]) => line(x, .1675, x + w, .1675, G));
        box(.653, .146, .082, .042, T); line(.68, .1675, .722, .1675, T);
        // the card holding the time slider and the cards
        box(.18, .2325, .795, .6985, S);
        box(.196, .26, .762, .086, S); line(.237, .316, .943, .316, T); dot(.943, .316, .011, T); box(.926, .278, .033, .024, T); line(.205, .305, .228, .305, G);
        // the seven level cards: [x, y, width, height, colour, has a figure underneath]
        const tiles = [[.197, .366, .18, .268, G], [.39, .366, .181, .268, GRN], [.585, .366, .18, .268, PUR], [.778, .366, .18, .268, AMB],
            [.197, .66, .18, .2425, TEAL], [.39, .66, .181, .2425, RED], [.585, .66, .18, .2425, S]];
        tiles.forEach(([x, y, w, h, c], i) => {
            box(x, y, w, h, c);
            line(x + w * .1, y + h * .12, x + w * .3, y + h * .12, G); dot(x + w * .93, y + h * .12, .014, S);
            line(x + w * .1, y + h * .3, x + w * (i === 4 ? .6 : .5), y + h * .3, T);
            if (i === 4) line(x + w * .1, y + h * .43, x + w * .25, y + h * .43, T);
            fill(x + w * .1, y + h * (i === 4 ? .56 : .5), w * .62, h * .13, T, .55);
            line(x + w * .1, y + h * .73, x + w * .36, y + h * .73, G);
            if (i < 6) box(x + w * .1, y + h * .82, w * .55, h * .09, c === S ? S : c);
            if (i < 6) { line(x + w * .62, y + h * .62, x + w * .74, y + h * .5, T); line(x + w * .74, y + h * .5, x + w * .86, y + h * .56, T); }
        });
        if (out.length > cap) { for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; } out.length = cap; }
        // the fragments the pixels start in (the loose windows of the problem), then the storm between them
        const frag = Array.from({ length: 6 }, () => ({ x: rnd(.03, .8) * W, y: rnd(.03, .75) * H, w: rnd(.1, .2) * W, h: rnd(.08, .16) * H }));
        pts2 = out.map((o, i) => { const f = frag[i % 6]; return { tx: o.tx, ty: o.ty, c: o.c, sx: f.x + Math.random() * f.w, sy: f.y + Math.random() * f.h, delay: (o.tx / W) * .3 + Math.random() * .22, arc: rnd(-34, 34), z: Math.random() }; });
    };
    const draw = () => {
        queued = false; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        // the last stretch: the gathered pixels give way to the real screenshot, so the picture is finished, not just outlined
        const done = ease(clamp((p - .8) / .2, 0, 1)); shot.style.opacity = done.toFixed(3);
        const R = 84, size = W < 640 ? 2 : 2;
        for (let c = 0; c < 8; c++) {
            ctx.fillStyle = `rgb(${cols[c]})`;
            for (const q of pts2) {
                if (q.c !== c) continue;
                const e = ease(clamp((p - q.delay) / .55, 0, 1));
                let x = q.sx + (q.tx - q.sx) * e, y = q.sy + (q.ty - q.sy) * e + Math.sin(e * Math.PI) * q.arc;
                if (reduced.matches === false && mx > -900) { const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy); if (d < R && d > .1) { const f = (1 - d / R) ** 2 * 18; x += dx / d * f; y += dy / d * f; } }
                ctx.globalAlpha = (.28 + .72 * e) * (.6 + .4 * q.z) * (1 - .8 * done);
                ctx.fillRect(Math.round(x), Math.round(y), size, size);
            }
        }
        ctx.globalAlpha = 1;
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const progress = () => { const r = fig.getBoundingClientRect(), vh = innerHeight, from = vh * .95, to = (vh - r.height) / 2; p = clamp((from - r.top) / (from - to), 0, 1); queue(); };
    const size = () => {
        const r = fig.getBoundingClientRect(); W = Math.max(280, r.width); H = Math.max(200, Math.min(W * (W < 640 ? .94 : .6) / (1440 / 800) + 14, 800)); dpr = Math.min(devicePixelRatio || 1, 2);
        cv.style.height = H + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        const cs = getComputedStyle(section); cols = [`${parse(cs.getPropertyValue("--accent"))}`, `${parse(cs.getPropertyValue("--text"))}`, "232, 150, 40"];
        cols = [parse(cs.getPropertyValue("--muted")), parse(cs.getPropertyValue("--accent-ink")), parse(cs.getPropertyValue("--accent")), "179, 38, 30", "30, 138, 115", "124, 92, 200", "200, 140, 40", "40, 160, 160"];
        build(); if (!reduced.matches && visible) progress(); else queue();
    };
    const onMove = e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; queue(); };
    const onLeave = () => { mx = my = -999; queue(); };
    new ResizeObserver(size).observe(fig); size();
    if (reduced.matches) return;
    watch(fig, v => {
        visible = v;
        if (v) { progress(); addEventListener("scroll", progress, { passive: true }); if (finePointer.matches) { cv.addEventListener("pointermove", onMove, { passive: true }); cv.addEventListener("pointerleave", onLeave, { passive: true }); } }
        else { removeEventListener("scroll", progress); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerleave", onLeave); }
    });
});

// =====================================================================================================================
// 17.5  grid beams: the CSS animation runs only while the Answer chapter is on screen
// =====================================================================================================================
safe("beams", () => { const b = $(".beams"); if (b && !reduced.matches) watch(b.parentElement, v => b.classList.toggle("is-live", v)); });

// =====================================================================================================================
// 17.4  the net worth rise: frame, summary, graph, counted figures, allocation, supporting text, in that order, once
// =====================================================================================================================
safe("nwrise", () => {
    const fig = $("[data-nwrise]"); if (!fig || reduced.matches) return;   // reduced motion keeps the finished, still figure
    const q = s => $(s, fig), qa = s => $$(s, fig);
    const inr2 = v => "₹" + v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const ph = (p, a, b) => ease(clamp((p - a) / (b - a), 0, 1));
    const frame = q(".nw-frame"), arow = q(".nw-arow"), drow = q(".nw-drow"), rule = q(".nw-rule"), total = q(".nw-total"), recv = q(".nw-recv");
    const kidsA = qa(".nw-kid-a"), kidsD = qa(".nw-kid-d"), carets = qa(".nw-caret"), nums = qa("[data-count]");
    const net = q(".nw-net"), assets = q(".nw-assets"), area = q(".nw-area"), dot = q(".nw-dot"), key = q(".nw-key"), gridLines = qa(".nw-grid line"), gridText = qa(".nw-grid text");
    const segs = qa(".nw-seg").map(c => { const [len] = c.getAttribute("stroke-dasharray").split(" ").map(Number); return { c, len, total: 2 * Math.PI * 40 }; });
    const ringText = qa(".nw-ring-a, .nw-ring-b"), lis = qa(".nw-legend li"), cap = q("figcaption");
    net.style.strokeDasharray = assets.style.strokeDasharray = "1";
    const show = (el, l, y = 0, x = 0) => { el.style.opacity = l.toFixed(3); el.style.transform = `translate(${((1 - l) * x).toFixed(1)}px, ${((1 - l) * y).toFixed(1)}px)`; };
    // One number, p from 0 to 1 as the figure scrolls into view: the frame, the Assets row opening into its accounts, the Debt row into its loans,
    // the rule and the total, the graph drawing itself, the allocation ring filling, the legend. Scrolling back up plays it all backwards.
    const apply = p => {
        const f = ph(p, 0, .1); frame.style.opacity = f.toFixed(3); frame.style.transform = `translateY(${((1 - f) * 26).toFixed(1)}px) scale(${(.985 + .015 * f).toFixed(4)})`;
        show(arow, ph(p, .06, .16), 18); carets[0].style.transform = `rotate(${(ph(p, .16, .3) * 90).toFixed(1)}deg)`;
        kidsA.forEach((k, i) => show(k, ph(p, .16 + i * .035, .27 + i * .035), 0, -14));
        show(drow, ph(p, .3, .4), 18); carets[1].style.transform = `rotate(${(ph(p, .4, .52) * 90).toFixed(1)}deg)`;
        kidsD.forEach((k, i) => show(k, ph(p, .4 + i * .035, .5 + i * .035), 0, -14));
        rule.style.transform = `scaleX(${ph(p, .52, .62).toFixed(3)})`; show(total, ph(p, .54, .66), 14); show(recv, ph(p, .66, .76), 8);
        const count = ph(p, .1, .62);   // the figures count up as the scroll goes
        nums.forEach(n => { n.textContent = inr2(Number(n.dataset.count) * count); });
        gridLines.forEach(l => { l.style.opacity = ph(p, .15, .3).toFixed(3); }); gridText.forEach(t => { t.style.opacity = ph(p, .2, .36).toFixed(3); });
        net.style.strokeDashoffset = (1 - ph(p, .3, .76)).toFixed(4); assets.style.strokeDashoffset = (1 - ph(p, .34, .8)).toFixed(4);
        area.style.opacity = ph(p, .6, .86).toFixed(3); dot.style.opacity = ph(p, .74, .82).toFixed(3); key.style.opacity = ph(p, .3, .42).toFixed(3);
        segs.forEach((s, i) => { const l = ph(p, .5 + i * .07, .76 + i * .07), d = s.len * l; s.c.setAttribute("stroke-dasharray", `${d.toFixed(2)} ${(s.total - d).toFixed(2)}`); });
        ringText.forEach(t => { t.style.opacity = ph(p, .78, .9).toFixed(3); });
        lis.forEach((li, i) => show(li, ph(p, .66 + i * .04, .8 + i * .04), 0, 10)); show(cap, ph(p, .9, 1), 6);
    };
    const mapP = () => { const r = fig.getBoundingClientRect(); return clamp((innerHeight * .92 - r.top) / (innerHeight * .77), 0, 1); };
    let queued = false, on = false;
    const tick = () => { queued = false; apply(mapP()); };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
    apply(0);
    watch(fig, v => {   // the scroll listener exists only while the figure is on screen
        if (v && !on) { addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); on = true; tick(); }
        else if (!v && on) { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); on = false; tick(); }
    });
});

// =====================================================================================================================
// 17.6  the install terminals: syntax colours, a typed install command, real installer output, Pause and Skip, a confirmed Copy
// =====================================================================================================================
safe("terminal", () => {
    const tokenise = text => {
        const parts = text.split(/(\s+|\|)/), toks = []; let first = true;
        for (const s of parts) {
            if (!s) continue; let cls = "";
            if (/^\s+$/.test(s)) cls = ""; else if (s === "|") { cls = "t-pipe"; first = true; }
            else if (first) { cls = "t-cmd"; first = false; }
            else if (/^-/.test(s)) cls = "t-flag"; else if (/:\/\//.test(s)) cls = "t-url"; else if (/^(~|%|\.\/|\/)/.test(s)) cls = "t-path";
            toks.push([s, cls]);
        }
        return toks;
    };
    $$(".code.tty").forEach(box => {
        const code = $("code", box), text = code.textContent, typed = box.classList.contains("term-typed");
        const chars = []; code.textContent = "";
        for (const [s, cls] of tokenise(text)) {
            const tok = document.createElement("span"); if (cls) tok.className = cls; code.append(tok);
            if (!typed) { tok.textContent = s; continue; }
            for (const ch of s) { const c = document.createElement("span"); c.textContent = ch; tok.append(c); chars.push(c); }
        }
        if (!typed) return;
        const out = $$(".to", box), caret = document.createElement("span"), pre = $("pre", box), mask = document.createElement("span");
        caret.className = "caret"; caret.setAttribute("aria-hidden", "true"); mask.className = "tmask"; mask.setAttribute("aria-hidden", "true"); pre.append(mask);
        let n = 0, timer = 0, state = reduced.matches ? "done" : "wait", seen = false, visible = false;
        // the whole command is always real text in the page; what has not been typed yet is only covered, by a mask in the terminal's own colour
        const upto = k => {
            n = k; const at = chars[k - 1] || null; if (at) at.after(caret); else code.prepend(caret);
            if (k >= chars.length) { mask.hidden = true; return; }
            const x = caret.offsetLeft; mask.hidden = false; mask.style.left = x + "px"; mask.style.width = Math.max(0, pre.scrollWidth - x) + "px";
        };
        const showOut = k => out.forEach((o, i) => o.classList.toggle("show", i < k));
        const paint = () => { box.dataset.state = state; box.classList.toggle("term-done", state === "done"); };
        const finish = () => { clearTimeout(timer); upto(chars.length); showOut(out.length); caret.remove(); mask.hidden = true; box.classList.add("entered"); state = "done"; paint(); };
        const delayFor = i => { const ch = text[i - 1] || "", base = 22 + Math.random() * 34; return ch === "|" ? 320 : ch === " " ? base * 1.7 : ch === "/" ? base * .7 : base; };
        const type = () => {
            if (state !== "run") return;
            if (document.hidden || !visible) { timer = setTimeout(type, 400); return; }
            if (n < chars.length) { upto(n + 1); timer = setTimeout(type, delayFor(n)); return; }
            // Enter is pressed, then the installer's own lines arrive one by one
            let k = 0; caret.remove(); timer = setTimeout(function line() {
                if (state !== "run") return;
                if (document.hidden || !visible) { timer = setTimeout(line, 400); return; }
                box.classList.add("entered"); k++; showOut(k);
                if (k < out.length) timer = setTimeout(line, k === 1 ? 700 : 420); else { state = "done"; paint(); timer = setTimeout(again, 5000); }
            }, 520);
        };
        // after a five second rest the install types itself out again, for as long as the terminal is on screen
        let due = false;
        const again = () => { if (state !== "done") return; if (visible && !document.hidden) start(); else due = true; };
        const start = () => { clearTimeout(timer); state = "run"; upto(0); showOut(0); box.classList.remove("entered", "term-done"); paint(); timer = setTimeout(type, 450); };
        if (reduced.matches) { finish(); return; }
        upto(0); showOut(0); box.classList.add("is-armed"); paint();
        watch(box, v => { visible = v; if (v && !seen) { seen = true; start(); } else if (v && due) { due = false; start(); } }, .6);
    });
});

// copy buttons: an icon, a label, and a small confirmation (the real command is copied by site.js)
safe("copy", () => {
    const svg = `<svg class="ic ic-copy" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.8"/><path d="M10.5 5.5V4a1.8 1.8 0 0 0-1.8-1.8H4A1.8 1.8 0 0 0 2.2 4v4.7A1.8 1.8 0 0 0 4 10.5h1.5"/></svg><svg class="ic ic-check" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.2 8.6 3.1 3.1 6.5-7.2" pathLength="1"/></svg>`;
    $$(".copy-btn").forEach(b => { const t = b.textContent.trim(); b.innerHTML = svg + `<span class="lbl"></span>`; $(".lbl", b).textContent = t; });
});

// =====================================================================================================================
// 17.7  kinetic type: the strongest statements only. Words (and, for the one headline, letters) rise into place once.
// =====================================================================================================================
safe("kinetic", () => {
    if (reduced.matches || !("IntersectionObserver" in window)) return;
    const split = (root, letters) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
        let k = 0;
        for (const node of nodes) {
            const frag = document.createDocumentFragment();
            for (const part of node.nodeValue.split(/(\s+)/)) {
                if (!part) continue;
                if (/^\s+$/.test(part)) { frag.append(part); continue; }
                const w = document.createElement("span"), inner = document.createElement("span"); w.className = "kw"; inner.className = "kw-i";
                if (letters) { w.setAttribute("aria-hidden", "true"); for (const ch of part) { const c = document.createElement("span"); c.className = "kc"; c.textContent = ch; c.style.setProperty("--i", k++); inner.append(c); } }
                else { inner.textContent = part; inner.style.setProperty("--i", k++); }
                w.append(inner); frag.append(w);
            }
            node.replaceWith(frag);
        }
        return k;
    };
    // Scroll-linked, and a different effect for each heading: how far each word (or letter, or line) has come is worked out
    // from where its heading sits in the window, so scrolling down plays it and scrolling back up plays it backwards.
    // No timers: nothing moves unless you scroll.
    const items = [];
    const rr = (a, b) => a + Math.random() * (b - a);
    const add = (sel, kind, opts = {}) => {
        const el = $(sel); if (!el) return;
        let units;
        if (kind === "split") units = $$(".ln", el);   // the hero keeps its own lines
        else {
            if (kind === "letters") el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
            split(el, kind === "letters"); units = $$(kind === "letters" ? ".kc" : ".kw-i", el);
            if (kind === "scatter") units.forEach(u => { u._r = { x: rr(-1, 1) * 110, y: rr(-1, 1) * 70, a: rr(-1, 1) * 16 }; });
        }
        el.classList.add("kin"); el.dataset.kin = kind;
        items.push({ el, kind, units, live: false, range: opts.range || .32 });
    };
    add("#top h1", "split", { range: .7 });
    add("#problem .display", "scatter", { range: .34 });
    add("#solution .statement", "letters", { range: .38 });
    add("#tour .display", "flip", { range: .3 });
    add("#concepts .display", "alt", { range: .3 });
    add("#setup .display", "wipe", { range: .34 });
    add(".turn", "rise", { range: .3 });
    add(".philosophy", "zoom", { range: .34 });
    const hero = $(".hero");
    const pose = {
        rise: (u, l) => { u.style.transform = `translateY(${((1 - l) * 108).toFixed(2)}%)`; },
        letters: (u, l) => { u.style.opacity = l.toFixed(3); u.style.transform = `translateY(${((1 - l) * .5).toFixed(3)}em)`; },
        scatter: (u, l) => { const r = u._r, k = 1 - l; u.style.opacity = (.2 + .8 * l).toFixed(3); u.style.transform = `translate(${(r.x * k).toFixed(1)}px, ${(r.y * k).toFixed(1)}px) rotate(${(r.a * k).toFixed(2)}deg)`; },
        flip: (u, l) => { u.style.opacity = l.toFixed(3); u.style.transformOrigin = "50% 100%"; u.style.transform = `rotateX(${(-90 * (1 - l)).toFixed(1)}deg)`; },
        alt: (u, l, i) => { u.style.opacity = l.toFixed(3); u.style.transform = `translateX(${((i % 2 ? 1 : -1) * (1 - l) * Math.min(90, innerWidth * .1)).toFixed(1)}px)`; },
        wipe: (u, l) => { u.style.clipPath = `inset(-.15em ${((1 - l) * 100).toFixed(1)}% -.15em -.15em)`; u.style.transform = `translateX(${(-(1 - l) * .35).toFixed(3)}em)`; },
        zoom: (u, l) => { u.style.opacity = l.toFixed(3); u.style.transform = `scale(${(1 + (1 - l) * .45).toFixed(3)})`; },
    };
    const apply = it => {
        const n = it.units.length;
        if (it.kind === "split") {   // leaving the hero: the lines slide apart and fade
            const p = clamp(scrollY / (hero.offsetHeight * it.range), 0, 1);
            it.units.forEach((u, i) => { u.style.transform = `translateX(${((i % 2 ? 1 : -1) * p * 90).toFixed(1)}px)`; u.style.opacity = (1 - p * .85).toFixed(3); });
            return;
        }
        const r = it.el.getBoundingClientRect(), p = clamp((innerHeight * .9 - r.top) / (innerHeight * it.range), 0, 1);
        it.units.forEach((u, i) => pose[it.kind](u, ease(clamp((p - i / n * .6) / .4, 0, 1)), i));
    };
    let queued = false;
    const run = () => { queued = false; items.forEach(it => { if (it.live) apply(it); }); };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
    let listening = false;
    const io = new IntersectionObserver(es => {
        es.forEach(e => { const it = items.find(x => x.el === e.target); it.live = e.isIntersecting; apply(it); });
        const any = items.some(x => x.live);
        if (any && !listening) { addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); listening = true; }
        else if (!any && listening) { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); listening = false; }
    }, { rootMargin: "0px 0px 10% 0px" });
    items.forEach(it => { apply(it); io.observe(it.el); });
});

// =====================================================================================================================
// 17.8  magnetic hero buttons (a fine pointer only), and a nav line that glides to the chapter you are in
// =====================================================================================================================
safe("magnetic", () => {
    const zone = $(".hero .cta"); if (!zone || reduced.matches || !finePointer.matches) return;
    const btns = $$(".btn", zone).map(el => ({ el, x: 0, y: 0, tx: 0, ty: 0 })); let raf = 0;
    const paint = () => {
        raf = 0; let moving = false;
        for (const b of btns) { b.x += (b.tx - b.x) * .16; b.y += (b.ty - b.y) * .16; if (Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y) > .02) moving = true; b.el.style.translate = `${b.x.toFixed(2)}px ${b.y.toFixed(2)}px`; }
        if (moving) raf = requestAnimationFrame(paint);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const near = e => { for (const b of btns) { const r = b.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy), reach = 70 + r.width / 2; if (d < reach) { b.tx = clamp(dx * .16, -7, 7); b.ty = clamp(dy * .22, -6, 6); } else { b.tx = b.ty = 0; } } kick(); };
    const away = () => { btns.forEach(b => { b.tx = b.ty = 0; }); kick(); };
    // listen only while the pointer is in or just around the hero buttons
    const field = zone.parentElement;
    field.addEventListener("pointerenter", () => document.addEventListener("pointermove", near, { passive: true }), { passive: true });
    field.addEventListener("pointerleave", () => { document.removeEventListener("pointermove", near); away(); }, { passive: true });
});
safe("jump-links", () => {
    // A link with data-jump="<group>" (the menu's Design Direction, the "See ..." links of the six words) opens the carousel on that group and brings it into view
    document.addEventListener("click", e => {
        const link = e.target.closest && e.target.closest("a[data-jump]"); if (!link) return;
        const chip = $(`.rg[data-group="${link.dataset.jump}"]`), rolo = $(".rolo"); if (!chip || !rolo || !rolo.classList.contains("is-live")) return;
        e.preventDefault(); chip.click(); history.replaceState(null, "", "#tour"); $(".rolo-groups", rolo).scrollIntoView({ block: "start" });
    });
});


// =====================================================================================================================
// 17.9  chapter entrances: a soft bloom of the new theme's light where the look changes, and the heading rule drawing in
// =====================================================================================================================
safe("entrances", () => {
    const scenes = $$("section.scene[data-theme], footer.scene[data-theme]");
    scenes.forEach((s, i) => {
        s.classList.add("env");
        if (i > 0 && scenes[i - 1].dataset.theme !== s.dataset.theme) { const b = document.createElement("div"); b.className = "bloom"; b.setAttribute("aria-hidden", "true"); s.prepend(b); }
    });
    if (reduced.matches || !("IntersectionObserver" in window)) { scenes.forEach(s => s.classList.add("entered")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("entered"); io.unobserve(e.target); } }), { threshold: .12 });
    scenes.forEach(s => io.observe(s));
});
// =====================================================================================================================
// the deck: the six words are a stack of wide panels, and scrolling pulls them out one by one, each from underneath the one above, downward.
// One engine, two modes. PIN, when the six panels fit the window: the stage sticks while the deck unfolds, then lets go (about 1.6 screens of scroll).
// FLOW, when they do not (a phone, a short window): no pin and no extra scroll; the same unfolding follows the deck as it moves up the page.
// The position of every panel is a function of one number, the scroll progress, so scrolling back folds it up again exactly. Transform and
// opacity only. Without the script, and for reduced motion, the six panels are simply a list.
// =====================================================================================================================
safe("deck", () => {
    const root = $("[data-deck]"); if (!root || reduced.matches) return;
    const stage = $(".dk-stage", root), deck = $(".dk-deck", root), header = $(".top"), panels = $$(".term", deck), N = panels.length;
    const canPin = typeof CSS !== "undefined" && CSS.supports && CSS.supports("overflow", "clip") && CSS.supports("position", "sticky");
    if (N < 2) return;
    const OV = .62, R = (N - 2) * OV + 1;   // the next panel starts when the one before is at 62%: R panel-lengths of progress in all
    const TAU = .24;   // seconds: how closely the panels follow the scroll (a wheel notch becomes a short glide, not a jump)
    let H = 0, ys = [], deckH = 0, mode = "flow", pinTop = 0, scrollLen = 0, peek = 12, shown = 0, lastShown = -1, live = false, raf = 0, prev = 0;
    const veils = panels.map(() => { const e = document.createElement("span"); e.className = "dk-veil"; e.setAttribute("aria-hidden", "true"); return e; });
    const lifts = panels.map(() => { const e = document.createElement("span"); e.className = "dk-lift"; e.setAttribute("aria-hidden", "true"); return e; });
    panels.forEach((p, i) => p.prepend(veils[i], lifts[i]));

    const place = P => {
        const raw = P * R;
        panels.forEach((el, i) => {
            const t = i === 0 ? 1 : ease(clamp(raw - (i - 1) * OV, 0, 1));
            const y = i * peek + (ys[i] - i * peek) * t, s = 1 - (1 - t) * i * .016;
            el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
            // a panel under the others is a shadowed slab, so no copy shows in the gaps; its face clears as it comes out from under the panel above it (how far below that one's top it is)
            veils[i].style.opacity = (i === 0 ? 0 : (1 - ease(clamp((y - ys[i - 1] - .15 * H) / (.55 * H), 0, 1)))).toFixed(3);
            lifts[i].style.opacity = (4 * t * (1 - t)).toFixed(3);                    // lifted only while it travels
        });
    };
    const flowRange = () => { const vh = innerHeight, A = vh * .74; return [A, Math.min(deckH + 24 < vh ? vh - deckH - 24 : vh * .1, A - vh * .2)]; };
    const progress = () => {
        const top = root.getBoundingClientRect().top;
        if (mode === "pin") return clamp((pinTop - top) / scrollLen, 0, 1);
        const [A, B] = flowRange(); return clamp((A - top) / (A - B), 0, 1);
    };
    // The scroll sets a target; the panels ease toward it and the loop stops by itself once they have arrived.
    const settle = now => {
        raf = 0;
        const dt = prev ? Math.min(.05, (now - prev) / 1000) : .016; prev = now;
        const target = progress(), d = target - shown;
        shown = Math.abs(d) < .0004 ? target : shown + d * (1 - Math.exp(-dt / TAU));
        if (shown !== lastShown) { lastShown = shown; place(shown); }
        if (shown !== target) { raf = requestAnimationFrame(settle); root.dataset.dk = "moving"; }
        else { prev = 0; root.dataset.dk = "rest"; }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(settle); };

    const measure = () => {
        root.classList.remove("dk-on", "dk-pin"); root.style.height = ""; stage.style.top = stage.style.height = ""; deck.style.height = "";
        panels.forEach(p => { p.style.height = ""; p.style.transform = ""; });
        H = Math.ceil(Math.max(...panels.map(p => p.offsetHeight)));   // every panel as tall as the tallest, so the rhythm is even
        const gap = parseFloat(getComputedStyle(deck).rowGap) || 10;
        deckH = N * H + (N - 1) * gap; ys = panels.map((_, i) => i * (H + gap));
        peek = innerWidth < 700 ? 9 : 13;
        pinTop = header.offsetHeight + 12;
        mode = canPin && deckH + pinTop + 16 <= innerHeight ? "pin" : "flow";
        root.classList.add("dk-on"); deck.style.height = deckH + "px";
        panels.forEach((p, i) => { p.style.height = H + "px"; p.style.zIndex = String(N - i); });
        if (mode === "pin") { scrollLen = Math.round((N - 1) * innerHeight * .50); root.classList.add("dk-pin"); stage.style.top = pinTop + "px"; stage.style.height = deckH + "px"; root.style.height = deckH + scrollLen + "px"; }
        else { scrollLen = 0; root.style.height = deckH + "px"; }
        shown = progress(); lastShown = shown; place(shown); root.dataset.dk = "rest";
    };

    // Tab into a panel that is still in the stack: bring it out first, so focus is never on something hidden under another panel
    const scrollForP = P => { const top = root.getBoundingClientRect().top; if (mode === "pin") return scrollY + top - pinTop + P * scrollLen; const [A, B] = flowRange(); return scrollY + top - (A - P * (A - B)); };
    deck.addEventListener("focusin", e => {
        const i = panels.indexOf(e.target.closest(".term")); if (i < 1) return;
        const P = ((i - 1) * OV + 1) / R; if (progress() >= P - .001) return;
        scrollTo({ top: scrollForP(P), behavior: "auto" });
    });

    // the scroll listener exists only while the deck is near the window
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting && !live) { live = true; addEventListener("scroll", kick, { passive: true }); kick(); }
        else if (!e.isIntersecting && live) { live = false; removeEventListener("scroll", kick); kick(); }
    }), { rootMargin: "100% 0px 100% 0px" }) : null;
    if (io) io.observe(root); else { live = true; addEventListener("scroll", kick, { passive: true }); }
    let timer = 0; const remeasure = () => { clearTimeout(timer); timer = setTimeout(measure, 120); };
    addEventListener("resize", remeasure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
});
})();
