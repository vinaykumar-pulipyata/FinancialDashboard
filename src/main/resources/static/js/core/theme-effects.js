/* Little effects behind the page, one per theme: Snow has falling snowflakes, Night has comets that now and then cross the sky, Fire has
   embers that rise and fade. One fixed canvas behind every card (so it never covers a figure; it shows in the gaps and through the
   translucent cards), click-through, drawn with requestAnimationFrame and only while the page is on show. The movement is in
   theme-effects-calc.js; the colours are two CSS variables (--fx-a, --fx-b, css/theme-effects.css) so each theme says its own.
   Nothing runs for a person who asked for less motion or more contrast, and it follows the theme as it changes. */
import { el, wantsLessMotion } from "./util.js";
import { EMBER_FLAME_MIN, SNOWFLAKE_MIN, cometAlpha, createComets, createEmbers, createSnow, emberAlpha, flameShape, snowflakeLines, stepComets, stepEmbers, stepSnow } from "./theme-effects-calc.js";

const EFFECT_OF = { light: "snow", dark: "comets", color: "embers" };
const MAX_DPR = 1.5;   // sharp enough for soft shapes, and cheap on a large screen

export function initThemeEffects() {
    if (typeof document === "undefined" || typeof window === "undefined" || typeof requestAnimationFrame !== "function" || !document.body) return;
    if (typeof window.matchMedia !== "function") return;
    const canvas = el("canvas", { className: "theme-fx" });
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;
    document.body.append(canvas);

    let kind = null, particles = null, colours = ["", ""], width = 0, height = 0, frame = 0, last = 0, dpr = 1;

    const allowed = () => !wantsLessMotion() && !window.matchMedia("(prefers-contrast: more)").matches && !document.hidden;
    const themeKind = () => EFFECT_OF[document.documentElement.dataset.theme] || null;

    function resize() {
        dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
        width = window.innerWidth; height = window.innerHeight;
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        build();
    }

    function build() {
        kind = themeKind();
        const style = getComputedStyle(canvas);
        colours = [style.getPropertyValue("--fx-a").trim() || "white", style.getPropertyValue("--fx-b").trim() || "white", style.getPropertyValue("--fx-c").trim() || "white"];
        particles = kind === "snow" ? createSnow(width, height) : kind === "embers" ? createEmbers(width, height) : kind === "comets" ? createComets() : null;
    }

    function disc(x, y, r, colour, alpha) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.fill();
    }

    function flame(x, y, height, lean, colour, alpha) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.beginPath();
        for (const [op, ...n] of flameShape(height, lean)) {
            if (op === "M") ctx.moveTo(x + n[0], y + n[1]);
            else ctx.bezierCurveTo(x + n[0], y + n[1], x + n[2], y + n[3], x + n[4], y + n[5]);
        }
        ctx.closePath();
        ctx.fill();
    }

    function draw(now, dt) {
        ctx.clearRect(0, 0, width, height);
        if (kind === "snow") {
            stepSnow(particles, dt, width, height, now);
            for (const f of particles) {
                const x = f.x + f.dx;
                disc(x, f.y, f.r * 2.2, colours[1], f.alpha * 0.18);   // a faint halo
                if (f.r < SNOWFLAKE_MIN) { disc(x, f.y, f.r, colours[0], f.alpha); continue; }   // too small for any shape: a dot
                ctx.globalAlpha = f.alpha; ctx.strokeStyle = colours[0]; ctx.lineWidth = Math.max(0.8, f.r * 0.3); ctx.lineCap = "round";
                ctx.beginPath();
                for (const [x1, y1, x2, y2] of snowflakeLines(f.r * 2.8, f.rot)) { ctx.moveTo(x + x1, f.y + y1); ctx.lineTo(x + x2, f.y + y2); }
                ctx.stroke();
            }
        } else if (kind === "embers") {
            stepEmbers(particles, dt, width, height, now);
            for (const e of particles) {
                const a = emberAlpha(e), progress = Math.min(1, e.life / e.span), x = e.x + e.dx;
                if (e.r < EMBER_FLAME_MIN) { disc(x, e.y, e.r * 1.4, colours[e.hot ? 1 : 0], a); continue; }   // a spark: too small for a flame
                const h = e.r * 5.4 * (1 - 0.5 * progress), lean = Math.sin(now / 170 + e.flick) * h * 0.2 + (e.dx - Math.sin((now - 80) / 900 + e.phase) * e.sway) * 0.6;   // the tip flickers and leans with the sway
                flame(x, e.y, h, lean, colours[e.hot ? 1 : 0], a);                       // the outer flame
                flame(x, e.y, h * 0.55, lean * 0.6, e.hot ? colours[2] : colours[1], a * 0.95);   // the hotter core
            }
        } else if (kind === "comets") {
            stepComets(particles, dt, width, height, now);
            for (const c of particles.list) {
                const a = cometAlpha(c), colour = colours[c.hot ? 1 : 0];
                const tx = c.x - c.vx * c.tail, ty = c.y - c.vy * c.tail;
                const tail = ctx.createLinearGradient(c.x, c.y, tx, ty);
                tail.addColorStop(0, colour); tail.addColorStop(1, "transparent");
                ctx.globalAlpha = a * 0.8; ctx.strokeStyle = tail; ctx.lineWidth = 1.6; ctx.lineCap = "round";
                ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(tx, ty); ctx.stroke();
                disc(c.x, c.y, 4.5, colour, a * 0.25);
                disc(c.x, c.y, 1.8, colours[0], a);
            }
        }
        ctx.globalAlpha = 1;
    }

    function tick(now) {
        frame = 0;
        if (!kind || !allowed()) { ctx.clearRect(0, 0, width, height); return; }
        const dt = Math.min(50, last ? now - last : 16);   // a long gap (a hidden tab) never throws the particles across the screen
        last = now;
        draw(now, dt);
        frame = requestAnimationFrame(tick);
    }

    function sync() {   // start, stop or change the effect to fit the theme and the person's settings
        cancelAnimationFrame(frame);
        frame = 0; last = 0;
        build();
        if (kind && allowed()) frame = requestAnimationFrame(tick); else ctx.clearRect(0, 0, width, height);
    }

    resize();
    sync();
    window.addEventListener("resize", () => { resize(); sync(); });
    document.addEventListener("visibilitychange", sync);
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    for (const query of ["(prefers-reduced-motion: reduce)", "(prefers-contrast: more)"]) window.matchMedia(query).addEventListener("change", sync);
}
