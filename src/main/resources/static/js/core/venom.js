/* The Venom symbiote buttons (css/venom.css): a living thing that lives on the primary buttons of forms and dialogs. When the cursor comes
   near one, tendrils grow out of its edge, hunt the cursor, wrap round it and hold on, follow it as it moves, and let go and draw back
   into the button when it leaves. The movement is core/venom-physics.js (springs and chains; pure maths); this file is the part that
   touches the page: it follows the pointer, gives each awake button a symbiote, and draws every tendril as a shaped SVG path in one
   shared, click-through layer over the page (so the tendrils can reach far outside the button without changing any layout).
   It is only drawing: the real pointer is never captured, moved or hidden, no event is stopped, and a click or a form submit goes
   through exactly as before. A disabled, working or switched-off button (data-venom="off") is left alone. The colours are not here: the
   layer takes them from the theme's own tokens in the stylesheet, so a change of theme recolours the tendrils at once.
   A touch screen has no cursor to hunt: a touch makes the tendrils reach for the touched spot for a moment, then let go.
   Nothing runs for a person who asked for reduced motion. The surface of the button (reflections, the click ripple, the working ring) is
   in the stylesheet; here it is only told where the cursor is (--vx, --vy) and when to wake up (the classes venom-near, venom-pulse). */
import { wantsLessMotion } from "./util.js";
import { VENOM_RANGE, distanceOutside } from "./venom-calc.js";
import { createSymbiote, stepSymbiote, tendrilShape } from "./venom-physics.js";

const SELECTOR = ".modal .btn-primary, .login-submit, .btn-venom";
const OFF = '[data-venom="off"]';
const SVG = "http://www.w3.org/2000/svg";
const PULSE_MS = 720, AWAKE_MS = 1200, TOUCH_MS = 1400;

const percent = n => (Math.min(1, Math.max(0, n)) * 100).toFixed(1) + "%";
const usable = button => !button.matches(OFF) && !button.disabled && button.getAttribute("aria-busy") !== "true";

function svg(tag, attributes = {}) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
}

export function initVenom() {
    if (typeof document === "undefined" || !document.body || wantsLessMotion()) return;
    const symbiotes = new Map();   // button -> { sym, parts }: only the buttons that are awake or still drawing back in
    let layer = null, defs = null, gradients = 0;
    let cursor = null, velocity = { x: 0, y: 0 }, previous = null, touch = null;
    let running = false, last = 0, frame = 0;

    const ensureLayer = () => {
        if (layer) return;
        layer = svg("svg", { class: "venom-layer", "aria-hidden": "true", focusable: "false" });
        defs = svg("defs");
        layer.append(defs);
        document.body.append(layer);
    };

    /* The drawing of one button's tendrils: for each, a gradient along it, the body and a highlight. Made once, then only their attributes change. */
    function makeParts(sym, tone) {
        ensureLayer();
        // the part of a tendril that is over its own button is hidden by a mask, so it comes out from under the button's edge
        const maskId = "venomMask" + (++gradients);
        const mask = svg("mask", { id: maskId, maskUnits: "userSpaceOnUse", x: "0", y: "0", width: "100%", height: "100%" });
        const hole = svg("rect", { fill: "black" });
        mask.append(svg("rect", { x: "0", y: "0", width: "100%", height: "100%", fill: "white" }), hole);
        defs.append(mask);
        const group = svg("g", { class: "venom-symbiote", mask: `url(#${maskId})` });
        // the tendrils take the colour of the button they belong to (its own --venom-body, which is the theme's accent unless a button sets another)
        if (tone) group.setAttribute("style", `--venom-t-body: color-mix(in srgb, ${tone} 82%, black); --venom-t-tip: color-mix(in srgb, ${tone} 52%, white); --venom-t-hi: color-mix(in srgb, ${tone} 22%, white)`);
        const parts = sym.tendrils.map(() => {
            const id = "venomGradient" + (++gradients);
            const gradient = svg("linearGradient", { id, gradientUnits: "userSpaceOnUse" });
            gradient.append(svg("stop", { offset: "0", class: "venom-stop-body" }), svg("stop", { offset: "0.55", class: "venom-stop-body" }), svg("stop", { offset: "1", class: "venom-stop-tip" }));
            defs.append(gradient);
            const pool = svg("path", { class: "venom-pool" });
            const body = svg("path", { class: "venom-body", fill: `url(#${id})` });
            const shine = svg("path", { class: "venom-shine", fill: "none" });
            group.append(pool, body, shine);
            return { gradient, pool, body, shine };
        });
        layer.append(group);
        return { group, parts, mask, hole };
    }

    function draw(entry, box) {
        const { hole } = entry.parts;
        hole.setAttribute("x", box.left.toFixed(1)); hole.setAttribute("y", box.top.toFixed(1));
        hole.setAttribute("width", box.width.toFixed(1)); hole.setAttribute("height", box.height.toFixed(1));
        hole.setAttribute("rx", entry.radius.toFixed(1)); hole.setAttribute("ry", entry.radius.toFixed(1));
        entry.sym.tendrils.forEach((t, i) => {
            const shape = tendrilShape(t), part = entry.parts.parts[i];
            if (!shape) { part.pool.removeAttribute("d"); part.body.removeAttribute("d"); part.shine.removeAttribute("d"); return; }
            part.pool.setAttribute("d", shape.pool);
            part.body.setAttribute("d", shape.body);
            part.shine.setAttribute("d", shape.shine);
            part.gradient.setAttribute("x1", shape.from.x.toFixed(1)); part.gradient.setAttribute("y1", shape.from.y.toFixed(1));
            part.gradient.setAttribute("x2", shape.to.x.toFixed(1)); part.gradient.setAttribute("y2", shape.to.y.toFixed(1));
        });
    }

    function tick(now) {
        frame = 0;
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
        last = now;
        const at = touch && now < touch.until ? { x: touch.x, y: touch.y } : cursor;
        if (touch && now >= touch.until) touch = null;
        for (const [button, entry] of [...symbiotes]) {
            const box = button.getBoundingClientRect();
            if (!box.width || !box.height || !button.isConnected) {   // the button is not on show any more (its dialog closed, e.g. Save was pressed): its box is all zeros, so the roots would swing to the page's top left corner; drop the tendrils where they are
                entry.parts.group.remove();
                entry.parts.mask.remove();
                symbiotes.delete(button);
                button.classList.remove("venom-near");
                continue;
            }
            const here = usable(button) ? at : null;
            stepSymbiote(entry.sym, { box, cursor: here, velocity, time: now / 1000 }, dt);
            draw(entry, box);
            const near = Boolean(here) && distanceOutside(box, here.x, here.y) < VENOM_RANGE;
            button.classList.toggle("venom-near", near);
            if (here && here.x >= box.left && here.x <= box.right && here.y >= box.top && here.y <= box.bottom) {
                button.style.setProperty("--vx", percent((here.x - box.left) / box.width));
                button.style.setProperty("--vy", percent((here.y - box.top) / box.height));
            }
            if (entry.sym.asleep) {   // all the way back in: nothing to draw until the cursor comes again
                entry.parts.group.remove();
                entry.parts.mask.remove();
                symbiotes.delete(button);
                button.classList.remove("venom-near");
            }
        }
        running = symbiotes.size > 0;
        if (running) frame = requestAnimationFrame(tick);
    }

    const start = () => { if (!running) { running = true; last = 0; frame = requestAnimationFrame(tick); } };

    /* Any usable button the cursor is within range of gets a symbiote (and keeps it until it has drawn all the way back in). */
    function wake(at) {
        for (const button of document.querySelectorAll(SELECTOR)) {
            if (symbiotes.has(button) || !usable(button)) continue;
            const box = button.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            if (distanceOutside(box, at.x, at.y) < VENOM_RANGE) {
                const sym = createSymbiote();
                const radius = typeof getComputedStyle === "function" ? parseFloat(getComputedStyle(button).borderTopLeftRadius) : NaN;
                const tone = typeof getComputedStyle === "function" ? getComputedStyle(button).getPropertyValue("--venom-body").trim() : "";
                const entry = { sym, parts: makeParts(sym, tone), radius: Number.isFinite(radius) ? radius : 12 };
                symbiotes.set(button, entry);
            }
        }
        if (symbiotes.size) start();
    }

    document.addEventListener("pointermove", e => {
        if (e.pointerType === "touch") return;   // a finger has nothing to hunt (a touch is handled on pointerdown)
        cursor = { x: e.clientX, y: e.clientY };
        const now = performance.now();
        if (previous && now > previous.t) {   // the cursor's speed in pixels a second, smoothed
            const sx = (e.clientX - previous.x) / ((now - previous.t) / 1000), sy = (e.clientY - previous.y) / ((now - previous.t) / 1000);
            velocity = { x: velocity.x * 0.6 + sx * 0.4, y: velocity.y * 0.6 + sy * 0.4 };
        }
        previous = { x: e.clientX, y: e.clientY, t: now };
        wake(cursor);
    }, { passive: true });

    const leave = () => { cursor = null; previous = null; velocity = { x: 0, y: 0 }; start(); };   // let go and draw back in
    document.addEventListener("pointerleave", leave, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave, { passive: true });

    function awaken(button, fx, fy) {
        button.style.setProperty("--rx", percent(fx));
        button.style.setProperty("--ry", percent(fy));
        button.classList.remove("venom-pulse");
        void button.offsetWidth;   // lets the ripple start again on a second press
        button.classList.add("venom-pulse", "venom-awake");
        clearTimeout(button.venomTimer);
        button.venomTimer = setTimeout(() => button.classList.remove("venom-awake"), AWAKE_MS);
        setTimeout(() => button.classList.remove("venom-pulse"), PULSE_MS);
    }

    const find = target => {
        const button = target && target.closest ? target.closest(SELECTOR) : null;
        return button && usable(button) ? button : null;
    };

    document.addEventListener("pointerdown", e => {
        if (e.pointerType === "touch" || e.pointerType === "pen") {   // no cursor to hunt: reach for the touch for a moment
            touch = { x: e.clientX, y: e.clientY, until: performance.now() + TOUCH_MS };
            wake(touch);
        }
        const button = find(e.target);
        if (!button) return;
        const box = button.getBoundingClientRect();
        awaken(button, box.width ? (e.clientX - box.left) / box.width : 0.5, box.height ? (e.clientY - box.top) / box.height : 0.5);
    }, { passive: true });

    document.addEventListener("keydown", e => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const button = find(e.target);
        if (button) awaken(button, 0.5, 0.5);
    }, { passive: true });
}
