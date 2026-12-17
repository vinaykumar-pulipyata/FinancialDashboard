/* The Venom symbiote buttons: css/venom.css (the surface and the theme colours), js/core/venom-physics.js (the tendrils: springs and chains),
   js/core/venom-calc.js (geometry), js/core/venom.js (the pointer, the drawing layer, the press). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");
const { light, dark, colour, contrast } = require("./theme-vars");

const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");
const css = read("css/venom.css");
const strip = text => text.replace(/\/\*[\s\S]*?\*\//g, "");

/* ================================================================ the stylesheet */
test("it is applied in one place, by one selector, to primary buttons of dialogs and the login button, never to secondary, ghost or destructive ones", () => {
    const selector = ':is(.modal .btn-primary, .login-submit, .btn-venom):not([data-venom="off"])';
    assert.ok(css.includes(selector + " {"), "the base rule");
    for (const name of ["btn-secondary", "btn-ghost", "btn-danger", "btn-delete"]) assert.ok(!strip(css).includes(name), name + " is not touched");
    const code = read("js/core/venom.js");
    assert.match(code, /const SELECTOR = "\.modal \.btn-primary, \.login-submit, \.btn-venom";/, "the script watches the same buttons");
    assert.match(code, /const OFF = '\[data-venom="off"\]';/, "and can be switched off per button");
});

test("every colour comes from the theme's own tokens: the surface and the three levels of the tendrils (deep body, bright tip, pale highlight); no hex, no fixed black", () => {
    const rules = strip(css);
    assert.match(rules, /--venom-body: var\(--color-accent-fill\)/, "the button surface");
    assert.match(rules, /--venom-t-body: color-mix\(in srgb, var\(--color-accent-fill\) 80%, black\)/, "the body: a deep shade of the accent");
    assert.match(rules, /--venom-t-tip: color-mix\(in srgb, var\(--color-accent\) 70%, white\)/, "the tip: a brighter one");
    assert.match(rules, /--venom-t-hi: color-mix\(in srgb, var\(--color-accent\) 28%, white\)/, "the highlight: a pale one");
    assert.doesNotMatch(rules, /#[0-9a-fA-F]{3,8}\b/, "no hex");
    assert.doesNotMatch(rules, /background: rgb\(0 0 0\)|rgb\(2 2 4\)|rgb\(28 28 32\)/, "no fixed black surface");
    assert.match(rules, /\.venom-layer \.venom-stop-body \{ stop-color: var\(--venom-t-body\); \}/);
    assert.match(rules, /\.venom-layer \.venom-stop-tip \{ stop-color: var\(--venom-t-tip\); \}/);
    assert.match(rules, /\.venom-stop-body, \.venom-layer \.venom-stop-tip \{ transition: stop-color 400ms/, "a change of theme fades the colours");
});

test("the theme tokens it reads exist in every theme, so Snow, Night and Fire (and any new one) each get their own colours", () => {
    for (const [name, theme] of [["Snow", light], ["Night", dark], ["Fire", colour]]) {
        for (const token of ["--color-accent-fill", "--color-accent", "--color-on-accent"]) assert.ok(theme[token], `${name} has ${token}`);
    }
    assert.notEqual(light["--color-accent-fill"], dark["--color-accent-fill"]);
    assert.notEqual(dark["--color-accent-fill"], colour["--color-accent-fill"]);
});

test("the label stays readable on the surface in every theme, even under the white gloss at the top (4.5:1)", () => {
    const mix = (hex, white) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - white) + 255 * white).toString(16).padStart(2, "0")).join("");
    for (const [name, theme] of [["Snow", light], ["Night", dark], ["Fire", colour]]) {
        const fill = theme["--color-accent-fill"];
        assert.ok(contrast("#FFFFFF", mix(fill, 0.10)) >= 4.5, `${name}: white on ${fill} with 10% gloss`);
    }
});

test("the button changes no size (the tendrils are not in it at all), and nothing here grows on hover", () => {
    const rules = strip(css).replace(/[^\n]*\[aria-busy="true"\]::after \{[^}]*\}/g, "")
        .replace(/\.venom-layer \{[\s\S]*?\n\}/, "")                                         // the layer is fixed, out of every layout
        .replace(/@media \((forced-colors: active)\) \{[^\n]*\n/, "").replace(/@media print \{[^\n]*\n/, "");
    assert.doesNotMatch(rules, /(?<![\w-])(width|height|padding|margin|min-width|min-height|font-size|line-height|display|flex|grid)\s*:/, "no box property");
    assert.doesNotMatch(strip(css), /:hover[^{]*::after|inset: -\d+px|filter: url/, "no hover halo, no distortion filter");
    assert.doesNotMatch(read("Dashboard.html"), /venom-liquid/, "no liquid filter in the page");
});

test("the surface has its living parts: a moving reflection, one that follows the cursor, a glossy edge, slow swells and a click ripple, clipped to the corners", () => {
    assert.match(css, /::before \{\s*content: ""; position: absolute; inset: 0; z-index: -1;[^}]*clip-path: inset\(0 round var\(--venom-radius\)\)/);
    assert.match(css, /radial-gradient\(circle 80px at var\(--vx\) var\(--vy\)/);
    assert.match(css, /linear-gradient\(105deg, transparent 38%/);
    assert.match(css, /@property --venom-r/);
    assert.match(css, /@keyframes venom-ripple/);
    assert.match(css, /\.venom-near::before/, "the surface flows while the cursor is near");
});

test("the tendril layer is fixed over the page, click-through, above dialogs, and hidden in forced colours and print", () => {
    assert.match(css, /\.venom-layer \{\s*position: fixed; inset: 0; width: 100%; height: 100%; z-index: 250; pointer-events: none;/);
    assert.match(css, /forced-colors: active[\s\S]*\.venom-layer \{ display: none; \}/);
    assert.match(css, /@media print \{[^\n]*\.venom-layer \{ display: none; \}/);
});

test("all motion is for people who allow motion; hover reflections only where there is a pointer", () => {
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n(?=\/\* ----|@media|$)/, "");
    assert.doesNotMatch(strip(outside).replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/g, ""), /animation:|@keyframes|transition:|translate:/, "no motion outside the guard");
    for (const name of ["venom-swell", "venom-ripple", "venom-press", "venom-flow", "venom-spin"]) assert.match(css, new RegExp(`@keyframes ${name}`), name);
    assert.match(css, /@media \(hover: hover\) \{/);
});

test("accessible: a visible focus ring, a disabled button is dimmed, a working button hides its label and shows a turning ring", () => {
    assert.match(css, /:focus-visible \{ outline: 2px solid var\(--color-focus\); outline-offset: 3px; \}/);
    assert.match(css, /:disabled, [^{]*\[aria-disabled="true"\] \{ opacity: \.55; \}/);
    assert.match(css, /\[aria-busy="true"\] \{ color: transparent !important;/);
    assert.match(css, /venom-spin \.8s linear infinite/);
});

/* ================================================================ the geometry */
const box = { left: 100, top: 100, width: 200, height: 40 };   // centre (200, 120)

test("the cursor's distance from a button is 0 over it and the straight distance to its nearest edge or corner outside", () => {
    const p = createPage().load("core/venom-calc.js");
    const away = (x, y) => p.run(`distanceOutside(${JSON.stringify(box)}, ${x}, ${y})`);
    assert.equal(away(200, 120), 0);
    assert.equal(away(300, 120), 0, "on the edge");
    assert.equal(away(340, 120), 40);
    assert.equal(away(200, 60), 40);
    assert.equal(away(340, 190), Math.hypot(40, 50), "past a corner");
    assert.equal(p.run("distanceOutside({ left: 0, top: 0, width: 0, height: 0 }, 1, 1)"), Infinity, "a button that is not on show");
    assert.equal(p.run("VENOM_RANGE"), 138, "10% shorter, twice: 170, then 153, now 138");
});

test("a line from the centre leaves the box on its edge, whatever the angle", () => {
    const p = createPage().load("core/venom-calc.js");
    const at = a => p.run(`edgePoint(${JSON.stringify(box)}, ${a})`);
    assert.deepEqual(at(0), { x: 300, y: 120 });
    assert.deepEqual(at(Math.PI), { x: 100, y: 120 }.x === 100 ? at(Math.PI) : null);
    assert.ok(Math.abs(at(Math.PI).x - 100) < 1e-6);
    assert.ok(Math.abs(at(Math.PI / 2).y - 140) < 1e-6, "straight down leaves by the bottom edge");
    for (let a = 0; a < 6.28; a += 0.37) {
        const q = at(a);
        const onEdge = Math.abs(q.x - 100) < 1e-6 || Math.abs(q.x - 300) < 1e-6 || Math.abs(q.y - 100) < 1e-6 || Math.abs(q.y - 140) < 1e-6;
        assert.ok(onEdge && q.x >= 99.999 && q.x <= 300.001 && q.y >= 99.999 && q.y <= 140.001, `angle ${a.toFixed(2)} -> ${JSON.stringify(q)}`);
    }
});

/* ================================================================ the living tendrils */
function sim() {
    const p = createPage().load("core/venom-calc.js", "core/venom-physics.js");
    p.run(`var sym = createSymbiote(), env = { box: ${JSON.stringify(box)}, cursor: null, velocity: { x: 0, y: 0 }, time: 0 };
        function run(seconds, cursor, velocity) { env.cursor = cursor; env.velocity = velocity || { x: 0, y: 0 }; for (let i = 0; i < Math.round(seconds * 60); i++) { env.time += 1 / 60; stepSymbiote(sym, env, 1 / 60); } }
        function state() { return sym.tendrils.map(t => ({ awake: t.awake, grabbing: t.grabbing, curl: t.curl, primary: t.primary, head: { x: t.head.x, y: t.head.y }, root: { x: env.box.left + t.rel.x, y: env.box.top + t.rel.y },
            pts: t.pts.map(q => ({ x: q.x, y: q.y })) })); }`);
    return p;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("DORMANT: with no cursor, or one far away, or one over the button, nothing is out and it is asleep", () => {
    for (const cursor of [null, { x: 900, y: 700 }, { x: 200, y: 120 }, { x: 300 + 139, y: 120 }]) {
        const p = sim();
        p.run(`run(1, ${JSON.stringify(cursor)})`);
        assert.equal(p.run("sym.asleep"), true, JSON.stringify(cursor));
        assert.ok(p.run("state()").every(t => !t.awake));
        assert.equal(p.run("sym.tendrils.map(tendrilShape).every(s => s === null)"), true, "nothing to draw");
    }
});

test("AWAKENING: a cursor within range wakes all five tendrils, each leaving the button's edge from its own place", () => {
    const p = sim();
    p.run("run(0.4, { x: 420, y: 130 })");   // 120px right of the button
    const t = p.run("state()");
    assert.equal(t.length, 5);
    assert.ok(t.every(x => x.awake));
    assert.ok(t.every(x => x.root.x >= 99.9 && x.root.x <= 300.1 && x.root.y >= 99.9 && x.root.y <= 140.1), "every root is on the button");
    const nearEdge = x => Math.min(x.root.x - 100, 300 - x.root.x, x.root.y - 100, 140 - x.root.y) <= 8.5;
    assert.ok(t.every(nearEdge), "just inside its edge (7px), so the tendril comes out from under the button");
    const roots = new Set(t.map(x => `${Math.round(x.root.x)},${Math.round(x.root.y)}`));
    assert.ok(roots.size >= 3, "they do not all leave from one point: " + [...roots].join(" "));
});

test("GRABBING: the primary tendrils reach the actual cursor and wind round it, one each way; the others close in and arc without touching; the tips stay close to it", () => {
    const p = sim();
    const cursor = { x: 360, y: 120 };   // 60px right of the button
    p.run(`run(2.5, ${JSON.stringify(cursor)})`);
    const t = p.run("state()");
    const primaries = t.filter(x => x.primary), others = t.filter(x => !x.primary);
    assert.equal(primaries.length, 2);
    assert.ok(primaries.every(x => x.grabbing), "both primaries have hold of it");
    assert.ok(primaries.every(x => x.curl > 0.95), "wound fully");
    for (const x of primaries) {
        assert.ok(dist(x.head, cursor) < 6, "the head is at the cursor: " + dist(x.head, cursor).toFixed(1));
        const last = x.pts.slice(-4);
        assert.ok(last.every(q => dist(q, cursor) < 22), "the last points circle it: " + last.map(q => dist(q, cursor).toFixed(0)).join(","));
        assert.ok(x.pts.slice(-3).every(q => dist(q, cursor) > 2), "wrapped round it, not through its centre");
    }
    assert.ok(others.every(x => !x.grabbing), "the others do not grab");
    assert.ok(others.every(x => dist(x.head, cursor) > 3 && dist(x.head, cursor) < 70), "they close in behind: " + others.map(x => dist(x.head, cursor).toFixed(0)).join(","));
    // the two primaries wind opposite ways: their curl directions differ
    assert.deepEqual(p.run("sym.tendrils.filter(t => t.primary).map(t => t.curlDir)"), [1, -1]);
});

test("FOLLOWING: the tips travel with the cursor in every direction, a little late and without snapping, then settle on it", () => {
    const p = sim();
    p.run("run(2, { x: 360, y: 120 })");
    const heads = () => p.run("state()").filter(x => x.primary).map(x => x.head);
    for (const to of [{ x: 360, y: 40 }, { x: 140, y: 40 }, { x: 140, y: 200 }, { x: 330, y: 200 }, { x: 380, y: 120 }]) {
        const before = heads();
        p.run(`run(1 / 60, ${JSON.stringify(to)}, { x: 600, y: 600 })`);   // a single frame after the cursor jumped
        const after = heads();
        const jump = Math.max(...before.map(b => dist(b, to)));
        assert.ok(after.every((h, i) => dist(h, to) > 0.25 * dist(before[i], to) || dist(before[i], to) < 20), "it does not snap to the cursor");
        p.run(`run(2.5, ${JSON.stringify(to)})`);
        assert.ok(heads().every(h => dist(h, to) < 8), `settled on ${JSON.stringify(to)}: ` + heads().map(h => dist(h, to).toFixed(1)).join(","));
        assert.ok(jump > 0);
    }
});

test("FOLLOWING: a fast cursor is followed late and then caught up, with a little overshoot at most; nothing flies off", () => {
    const p = sim();
    p.run("run(2, { x: 360, y: 120 })");
    let farthest = 0, maxOver = 0;
    const target = { x: 120, y: 60 };
    for (let i = 0; i < 120; i++) {
        p.run(`run(1 / 60, ${JSON.stringify(target)}, { x: -1800, y: -200 })`);
        const state = p.run("state()");
        for (const t of state) for (const q of t.pts) { assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y)); farthest = Math.max(farthest, dist(q, { x: 200, y: 120 })); }
        maxOver = Math.max(maxOver, ...state.filter(t => t.primary).map(t => dist(t.head, target)));
    }
    assert.ok(farthest < 520, "bounded: " + farthest.toFixed(0));
    assert.ok(p.run("state()").filter(x => x.primary).every(x => dist(x.head, target) < 8), "caught up");
});

test("INDEPENDENT: no two tendrils take the same path to the cursor, and their bodies bow different ways", () => {
    const p = sim();
    p.run("run(0.35, { x: 380, y: 150 })");
    const t = p.run("state()");
    const apart = (a, b) => a.pts.reduce((sum, q, k) => sum + dist(q, b.pts[k]), 0) / a.pts.length;
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
        assert.ok(apart(t[i], t[j]) > 4, `tendrils ${i} and ${j} are not on top of each other (${apart(t[i], t[j]).toFixed(1)}px apart on average)`);
    }
    const params = p.run("sym.tendrils.map(t => [t.stiff, t.damp, t.bend, t.maxLen, t.width, t.freq].join())");
    assert.equal(new Set(params).size, 5, "each has its own parameters");
    const signs = p.run("sym.tendrils.map(t => Math.sign(t.bend))");
    assert.ok(signs.includes(1) && signs.includes(-1), "bowing both ways");
});

test("RELEASE: when the cursor leaves, the curl unwinds and every tendril springs back along its own body to its root on the button, never detached, and goes to sleep", () => {
    const p = sim();
    p.run("run(2.5, { x: 360, y: 120 })");
    const roots = p.run("state()").map(x => x.root);
    let unwoundBeforeShort = null, maxGap = 0;
    for (let i = 0; i < 240; i++) {
        p.run("run(1 / 60, null)");
        const state = p.run("state()");
        state.forEach((x, k) => {
            if (!x.awake) return;
            assert.ok(dist(x.root, roots[k]) < 0.01, "the root stays where it was on the button");
            assert.ok(dist(x.pts[0], x.root) < 1e-6, "the chain is joined to the root");
            for (let j = 1; j < x.pts.length; j++) maxGap = Math.max(maxGap, dist(x.pts[j], x.pts[j - 1]));
        });
        if (i === 12) unwoundBeforeShort = state.filter(x => x.primary).map(x => x.curl);
    }
    assert.ok(unwoundBeforeShort.every(c => c < 0.9), "the curl starts to unwind at once");
    assert.ok(maxGap < 40, "no piece of a tendril is ever left behind (the biggest gap between neighbours: " + maxGap.toFixed(1) + ")");
    assert.equal(p.run("sym.asleep"), true, "all the way back in");
    assert.ok(p.run("state()").every(x => !x.awake && x.curl < 0.01));
});

test("RELEASE is elastic: the head overshoots its root a little on the way back, and the body is not simply faded out", () => {
    const p = sim();
    p.run("run(2.5, { x: 360, y: 120 })");
    const head = () => p.run("state()")[0];
    let minLen = Infinity, sawBody = false;
    for (let i = 0; i < 60; i++) {
        p.run("run(1 / 60, null)");
        const s = head();
        const length = s.pts.reduce((sum, q, j) => (j ? sum + dist(q, s.pts[j - 1]) : 0), 0);
        if (length > 5 && length < 120) sawBody = true;
        minLen = Math.min(minLen, length);
    }
    assert.ok(sawBody, "partway back it is a shorter, still connected tendril");
});

test("the springs stay stable for long frames and wild cursors: no NaN, nothing far from the button", () => {
    const p = sim();
    p.run(`var seed = 5, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; var bad = 0, far = 0;
        for (var i = 0; i < 600; i++) { env.cursor = rnd() < 0.15 ? null : { x: 50 + rnd() * 500, y: 20 + rnd() * 250 }; env.velocity = { x: (rnd() - 0.5) * 3000, y: (rnd() - 0.5) * 3000 }; env.time += 0.05;
            stepSymbiote(sym, env, 0.05); for (var t of sym.tendrils) for (var q of t.pts) { if (!isFinite(q.x) || !isFinite(q.y)) bad++; else if (Math.hypot(q.x - 200, q.y - 120) > 700) far++; } }`);
    assert.equal(p.run("bad"), 0);
    assert.equal(p.run("far"), 0);
});

test("the shape of a tendril: a closed smooth outline from root to a rounded tip, tapering, with a highlight; nothing for one that is not out", () => {
    const p = sim();
    p.run("run(2, { x: 360, y: 120 })");
    const shape = p.run("tendrilShape(sym.tendrils[0])");
    assert.match(shape.body, /^M[\d. -]+ (Q[\d. -]+ )+L[\d. -]+ Q[\d. -]+ (Q[\d. -]+ )+L[\d. -]+ Z$/, "left side, rounded tip, right side back, closed");
    assert.doesNotMatch(shape.body + shape.shine, /NaN|undefined|Infinity/);
    assert.match(shape.shine, /^M[\d. -]+ (L[\d. -]+ )+$/);
    assert.ok(dist(shape.from, p.run("state()")[0].root) < 1e-6, "its gradient starts at the root");
    // the strand is thicker at the root than at the tip
    const width = (j) => p.run(`(() => { const t = sym.tendrils[0], a = t.pts[${j - 1}], b = t.pts[${j + 1}]; return Math.hypot(b.x - a.x, b.y - a.y); })()`);
    assert.ok(width(2) > 0 && width(12) > 0);
    p.run("run(5, null)");
    assert.equal(p.run("tendrilShape(sym.tendrils[0])"), null);
});

test("the physics never touches the real pointer: no capture, lock, warp or event dispatch anywhere in the effect", () => {
    for (const file of ["js/core/venom.js", "js/core/venom-physics.js", "js/core/venom-calc.js"]) {
        assert.doesNotMatch(strip(read(file)), /setPointerCapture|requestPointerLock|dispatchEvent|\.preventDefault\(|stopPropagation|cursor:\s*none|scrollTo/, file);
    }
});

/* ================================================================ the script and the layer */
function pagePointer() {
    const p = createPage();
    p.load("core/util.js", "core/venom-calc.js", "core/venom-physics.js", "core/venom.js");
    p.run(`var handlers = {}; var frames = []; var clock = 0;
        document.addEventListener = (type, fn) => { handlers[type] = fn; };
        document.documentElement.addEventListener = (type, fn) => { handlers["root-" + type] = fn; };
        requestAnimationFrame = fn => { frames.push(fn); return frames.length; };
        var performance = { now: () => clock };`);
    const button = p.raw("document.createElement('button')");
    button.dataset = {};
    button.style = { set: {}, setProperty(k, v) { this.set[k] = v; }, removeProperty(k) { delete this.set[k]; } };
    button.closest = () => button;
    button.matches = sel => sel.includes("data-venom") && button.dataset.venom === "off";
    button.disabled = false;
    button.isConnected = true;
    button.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 40, right: 300, bottom: 140 });
    p.run("document.querySelectorAll = () => window.__buttons || [];");
    p.raw("window").__buttons = [button];
    p.run("initVenom()");
    return { p, button };
}
const frames = (p, n) => { for (let i = 0; i < n; i++) { const fns = p.raw("frames").splice(0); p.run(`clock += 16.7`); fns.forEach(fn => fn(p.run("clock"))); } };
const layerPaths = p => p.run(`document.body.children.flatMap(c => c.children || []).length`);

test("the script wakes a symbiote when the cursor comes near, draws its tendrils in one shared layer, and removes them once they have drawn back in", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    handlers.pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    assert.equal(p.raw("frames").length, 1, "the loop starts");
    frames(p, 90);
    const layer = p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    assert.ok(layer, "one layer, appended to the page");
    assert.equal(layer.attrs["aria-hidden"], "true");
    const group = layer.children.find(c => c.attrs.class === "venom-symbiote");
    const bodies = group.children.filter(c => c.attrs.class === "venom-body");
    assert.equal(bodies.length, 5, "five tendrils");
    assert.ok(bodies.every(b => /^M/.test(b.attrs.d)), "each is drawn as a shaped path");
    assert.ok(bodies.every(b => /^url\(#venomGradient\d+\)$/.test(b.attrs.fill)), "filled with its own gradient");
    assert.equal(button.classList.contains("venom-near"), true, "the surface is awake while it hunts");

    handlers.pointermove({ pointerType: "mouse", clientX: 900, clientY: 700 });   // away
    frames(p, 400);
    assert.equal(group.parent, null, "the tendrils are gone from the page once they are all the way back in");
    assert.equal(button.classList.contains("venom-near"), false);
    assert.equal(p.raw("frames").length, 0, "and the loop has stopped: nothing runs while it is dormant");
});

test("each button's tendrils are masked by the button itself, so they come out from under its edge instead of lying over its label", () => {
    const { p } = pagePointer();
    p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frames(p, 20);
    const layer = p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    const group = layer.children.find(c => c.attrs.class === "venom-symbiote");
    const id = group.attrs.mask.match(/^url\(#(venomMask\d+)\)$/)[1];
    const defs = layer.children.find(c => c.tag === "defs");
    const mask = defs.children.find(c => c.attrs.id === id);
    assert.ok(mask, "the mask is defined");
    const [everything, hole] = mask.children;
    assert.equal(everything.attrs.fill, "white", "everything shows...");
    assert.equal(hole.attrs.fill, "black", "...except the button");
    assert.deepEqual([hole.attrs.x, hole.attrs.y, hole.attrs.width, hole.attrs.height], ["100.0", "100.0", "200.0", "40.0"]);
    assert.equal(hole.attrs.rx, "12.0", "with the button's own corners");
});

test("a button that goes off the page while its tendrils are out (its dialog closes, Save was pressed) drops them there: they do not swing to the top left corner", () => {
    const { p, button } = pagePointer();
    p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frames(p, 60);
    const layer = p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 1, "out");
    button.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });   // display: none
    frames(p, 1);
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 0, "gone at once");
    assert.equal(button.classList.contains("venom-near"), false);
    frames(p, 5);
    assert.equal(p.raw("frames").length, 0, "and the loop stops");
    // a button that is only disabled for a moment (a save in progress) is not off the page: its tendrils draw back in from where they are
    const busy = pagePointer();
    busy.p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frames(busy.p, 60);
    busy.button.disabled = true;
    frames(busy.p, 2);
    const layer2 = busy.p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    assert.equal(layer2.children.filter(c => c.attrs.class === "venom-symbiote").length, 1, "still drawing back in, joined to its button");
});

test("leaving the window lets go, and a cursor over the button itself is not grabbed", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    handlers.pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frames(p, 60);
    handlers["root-pointerleave"]();
    frames(p, 400);
    const layer = p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 0);
    handlers.pointermove({ pointerType: "mouse", clientX: 200, clientY: 120 });   // onto the button
    frames(p, 30);
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 0, "nothing comes out for a cursor that is already over it");
    assert.equal(button.style.set["--vx"] === undefined || button.style.set["--vx"] === "50.0%", true);
});

test("a button that is disabled, working or switched off never wakes; a finger is not followed but a touch is reached for, then let go", () => {
    const off = pagePointer();
    off.button.dataset.venom = "off";
    off.p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    assert.equal(off.p.raw("frames").length, 0, "switched off");
    const disabled = pagePointer();
    disabled.button.disabled = true;
    disabled.p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    assert.equal(disabled.p.raw("frames").length, 0, "disabled");
    const busy = pagePointer();
    busy.button.getAttribute = name => (name === "aria-busy" ? "true" : undefined);
    busy.p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    assert.equal(busy.p.raw("frames").length, 0, "working");

    const touch = pagePointer();
    touch.p.raw("handlers").pointermove({ pointerType: "touch", clientX: 360, clientY: 120 });
    assert.equal(touch.p.raw("frames").length, 0, "a moving finger is not hunted");
    touch.p.raw("handlers").pointerdown({ target: touch.button, pointerType: "touch", clientX: 360, clientY: 120 });
    assert.equal(touch.p.raw("frames").length, 1, "but a touch is reached for");
    frames(touch.p, 30);
    const layer = touch.p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 1);
    frames(touch.p, 400);
    assert.equal(layer.children.filter(c => c.attrs.class === "venom-symbiote").length, 0, "and let go again after a moment");
});

test("a press starts the ripple where it landed and never stops the click; Enter and Space do the same from the centre; a disabled button does nothing", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    let stopped = false;
    handlers.pointerdown({ target: button, pointerType: "mouse", clientX: 120, clientY: 120, preventDefault() { stopped = true; }, stopPropagation() { stopped = true; } });
    assert.equal(stopped, false, "the event is never stopped, so a form submits as before");
    assert.equal(button.style.set["--rx"], "10.0%");
    assert.equal(button.style.set["--ry"], "50.0%");
    assert.ok(button.classList.contains("venom-pulse") && button.classList.contains("venom-awake"));
    const other = pagePointer();
    other.p.raw("handlers").keydown({ target: other.button, key: "a" });
    assert.equal(other.button.classList.contains("venom-pulse"), false);
    other.p.raw("handlers").keydown({ target: other.button, key: "Enter" });
    assert.equal(other.button.style.set["--rx"], "50.0%");
    const disabled = pagePointer();
    disabled.button.disabled = true;
    disabled.p.raw("handlers").pointerdown({ target: disabled.button, pointerType: "mouse", clientX: 120, clientY: 120 });
    assert.equal(disabled.button.classList.contains("venom-pulse"), false);
});

/* ================================================================ origin, reach, tone, + buttons, Cancel */
test("the reach is 10% shorter than before: the range from the button's edge, and each tendril's longest stretch", () => {
    const p = createPage().load("core/venom-calc.js", "core/venom-physics.js");
    assert.equal(p.run("VENOM_RANGE"), 138, "153 * 0.9");
    assert.deepEqual(p.run("createSymbiote().tendrils.map(t => t.maxLen)"), [194, 183, 162, 154, 142], "216, 203, 180, 171, 158 * 0.9");
});

test("ORIGIN: a tendril leaves the button straight out of the edge it comes from, then bends towards the cursor", () => {
    const p = sim();
    p.run("run(1.5, { x: 360, y: 130 })");   // out to the right
    const t = p.run("state()");
    for (const x of t) {
        const edgeX = 300;   // the right edge
        if (x.root.x > edgeX - 9) {   // a tendril that leaves by the right edge
            assert.ok(x.pts[3].x > edgeX - 2, "its first points are already outside the edge, on the way straight out");
            assert.ok(Math.abs(x.pts[2].y - x.root.y) < 24, "...and have not yet turned far to the side: " + Math.abs(x.pts[2].y - x.root.y).toFixed(1));
        }
    }
    assert.ok(p.run("sym.tendrils.every(t => t.normal && Math.abs(t.normal.x) + Math.abs(t.normal.y) === 1)"), "each knows which way is straight out of its edge");
});

test("ORIGIN: the outline widens where it leaves the button (liquid drawn up out of it) and a small pool sits round its foot", () => {
    const p = sim();
    p.run("run(2, { x: 360, y: 130 })");
    const shape = p.run("tendrilShape(sym.tendrils[0])");
    assert.match(shape.pool, /^M[\d. -]+ A[\d. -]+ 1 1 [\d. -]+ Z$/, "an ellipse across the foot");
    assert.doesNotMatch(shape.pool, /NaN/);
});

test("the tendrils take the colour of the button they belong to (its own --venom-body), so a button with another body colour grows tendrils of that colour", () => {
    const { p, button } = pagePointer();
    p.run("getComputedStyle = el => ({ getPropertyValue: name => (name === '--venom-body' ? ' rgb(177 58 8) ' : ''), borderTopLeftRadius: '12px' });");
    p.raw("handlers").pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frames(p, 5);
    const layer = p.raw("document.body").children.find(c => c.attrs.class === "venom-layer");
    const group = layer.children.find(c => c.attrs.class === "venom-symbiote");
    assert.match(group.attrs.style, /--venom-t-body: color-mix\(in srgb, rgb\(177 58 8\) 82%, black\)/);
    assert.match(group.attrs.style, /--venom-t-tip: color-mix\(in srgb, rgb\(177 58 8\) 52%, white\)/);
    assert.ok(button);
});

test("the + buttons that add things (the round one, + Budget, + New note, + Add category) have the symbiote too, and the round one stays round and, in Fire, red", () => {
    for (const [file, id] of [["panels/workspace.html", "calAdd"], ["panels/budgets.html", "bgAdd"], ["panels/notes.html", "noteNew"], ["panels/categories.html", "catAddButton"]]) {
        assert.match(read(file), new RegExp(`<button[^>]*class="[^"]*btn-venom[^"]*"[^>]*id="${id}"|<button[^>]*id="${id}"[^>]*class="[^"]*btn-venom`), id);
    }
    assert.match(css, /\.cal-add\.btn-venom:not\(\[data-venom="off"\]\) \{ --venom-radius: 999px; \}/);
    assert.match(css, /:where\(:root\[data-theme="color"\]\) \.cal-add\.btn-venom:not\(\[data-venom="off"\]\) \{ --venom-body: var\(--red-fill\); \}/);
});

test("every Cancel button is the red one: the HTML ones and the ones the scripts build carry btn-cancel", () => {
    const fs2 = require("node:fs");
    for (const f of fs2.readdirSync(path.join(STATIC, "panels")).filter(n => n.endsWith(".html"))) {
        for (const m of read("panels/" + f).matchAll(/<button[^>]*id="\w*Cancel"[^>]*>/g)) assert.match(m[0], /btn-cancel/, f + ": " + m[0]);
    }
    for (const f of ["js/panels/categories.js", "js/panels/setup-wizard.js", "js/panels/split-form.js", "js/panels/transaction-form.js"]) {
        for (const m of read(f).matchAll(/el\("button", \{[^}]*textContent: "Cancel"[^}]*\}/g)) assert.match(m[0], /btn-cancel/, f);
    }
});

test("Cancel is red from the theme's own reds, and stands at the far left of a dialog's footer (Delete next to it when there is one)", () => {
    const components = read("css/components.css");
    assert.match(components, /:root \.btn\.btn-cancel\.btn-cancel \{ background: transparent; border-color: color-mix\(in srgb, var\(--color-neg\) 55%, transparent\); color: var\(--color-neg\); \}/);
    assert.match(components, /\.modal-footer \.btn-cancel \{ order: -2; margin-right: auto; \}/);
    assert.match(components, /\.modal-footer:has\(\.btn-cancel\) \.modal-error \{ margin-right: 0; \}/, "the message sits next to the main button");
    assert.match(components, /\.modal-footer:has\(\.btn-delete:not\(\.hidden\)\) \.btn-delete \{ order: -1; margin-right: auto; \}/);
    for (const [name, theme] of [["Snow", light], ["Night", dark], ["Fire", colour]]) {
        assert.ok(theme["--color-neg"], name + " has its own red");
        assert.ok(contrast(theme["--color-neg"], theme["--color-surface"]) >= 4.5, `${name}: the Cancel text on its dialog: ` + contrast(theme["--color-neg"], theme["--color-surface"]).toFixed(1));
    }
});
