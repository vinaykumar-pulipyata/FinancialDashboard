/* The Venom symbiote buttons: css/venom.css (the look), js/core/venom-calc.js (where the tendril goes), js/core/venom.js (the cursor, the press). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");
const { light, dark, colour, contrast } = require("./theme-vars");

const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");
const css = read("css/venom.css");
const strip = text => text.replace(/\/\*[\s\S]*?\*\//g, "");

test("it is applied in one place, by one selector, to primary buttons of dialogs and the login button, never to secondary, ghost or destructive ones", () => {
    const selector = ':is(.modal .btn-primary, .login-submit, .btn-venom):not([data-venom="off"])';
    assert.ok(css.includes(selector + " {"), "the base rule");
    for (const name of ["btn-secondary", "btn-ghost", "btn-danger", "btn-delete"]) assert.ok(!strip(css).includes(name), name + " is not touched");
    const code = read("js/core/venom.js");
    assert.match(code, /const SELECTOR = "\.modal \.btn-primary, \.login-submit, \.btn-venom";/, "the script watches the same buttons");
    assert.match(code, /const OFF = '\[data-venom="off"\]';/, "and can be switched off per button");
});

test("the button keeps the theme's own colour: the surface is built from --color-accent-fill, with no black of its own and no hex", () => {
    const rules = strip(css);
    assert.match(rules, /--venom-body: var\(--color-accent-fill\)/);
    assert.match(rules, /linear-gradient\(180deg, var\(--venom-body\), color-mix\(in srgb, var\(--venom-body\) 80%, black\)\)/, "the base is the theme's accent, a little deeper at the foot");
    assert.doesNotMatch(rules, /background: rgb\(0 0 0\)|rgb\(2 2 4\)|rgb\(28 28 32\)/, "no fixed black surface");
    assert.match(rules, /color: var\(--color-on-accent\) !important/, "the label keeps the theme's own on-accent colour");
    assert.doesNotMatch(rules, /#[0-9a-fA-F]{3,8}\b/);
});

test("the label stays readable on the surface in every theme, even under the white gloss at the top (4.5:1)", () => {
    const mix = (hex, white) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - white) + 255 * white).toString(16).padStart(2, "0")).join("");
    for (const [name, theme] of [["Snow", light], ["Night", dark], ["Fire", colour]]) {
        const fill = theme["--color-accent-fill"];
        assert.ok(contrast("#FFFFFF", mix(fill, 0.10)) >= 4.5, `${name}: white on ${fill} with 10% gloss`);
    }
});

test("it changes no size: only absolute pseudo-elements, colours, the corners and a few individual transform properties", () => {
    const rules = strip(css).replace(/[^\n]*\[aria-busy="true"\]::after \{[^}]*\}/g, "")   // the working ring has its own small size (components.css gives the same one)
        .replace(/[^\n]*::after \{\s*content: ""[\s\S]*?\n\}/, "")                        // the tendril is out of the layout (position: absolute)
        .replace(/@media \((forced-colors: active)\) \{[^\n]*\n/, "").replace(/@media print \{[^\n]*\n/, "");
    assert.doesNotMatch(rules, /\b(width|height|padding|margin|min-width|min-height|font-size|line-height|display|flex|grid)\s*:/, "no box property");
    assert.match(css, /::after \{\s*content: ""; position: absolute;/, "the tendril is absolutely positioned, behind the surface");
});

test("the tendril is a strand with a drop at its tip that grows from the button's centre towards the cursor and shows only past the button's edge", () => {
    assert.match(css, /::after \{[\s\S]*?z-index: -2;[\s\S]*?width: 420px;/, "behind the surface (z-index -1), so it only shows outside it");
    assert.match(css, /::before \{\s*content: ""; position: absolute; inset: 0; z-index: -1;/);
    assert.match(css, /transform-origin: 0 50%; transform: rotate\(var\(--ang, 0deg\)\) scaleX\(var\(--k, 0\)\)/, "turned to the cursor, as long as --k says");
    assert.match(css, /opacity: min\(1, calc\(var\(--k, 0\) \* 14\)\)/, "invisible when none of it is out");
    assert.match(css, /clip-path: path\("M0 4 C/, "a tapering shape");
    assert.match(css, /\.venom-reaching::after \{ animation: venom-writhe/, "it sways only while it is out");
});

test("hovering the button does not make anything grow: no rule widens a halo or an edge on hover or focus", () => {
    const rules = strip(css);
    assert.doesNotMatch(rules, /:hover[^{]*::after|:focus-visible[^{]*::after|inset: -\d+px|filter: url/, "no hover expansion, no halo, no distortion filter");
    assert.doesNotMatch(read("Dashboard.html"), /venom-liquid/, "the old liquid filter is gone");
});

test("the surface has its living parts: a moving reflection, one that follows the cursor, a glossy edge, slow swells and a click ripple", () => {
    assert.match(css, /::before \{[\s\S]*?clip-path: inset\(0 round var\(--venom-radius\)\)/);
    assert.match(css, /radial-gradient\(circle 80px at var\(--vx\) var\(--vy\)/);
    assert.match(css, /linear-gradient\(105deg, transparent 38%/);
    assert.match(css, /@property --venom-r/);
    assert.match(css, /@keyframes venom-ripple/);
});

test("all motion is for people who allow motion; hover reflections only where there is a pointer; forced colours and print fall back", () => {
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n(?=@media|$)/, "");
    assert.doesNotMatch(strip(outside), /animation:|@keyframes|transition:|translate:/, "no motion outside the guard");
    for (const name of ["venom-swell", "venom-writhe", "venom-ripple", "venom-press", "venom-flow", "venom-spin"]) assert.match(css, new RegExp(`@keyframes ${name}`), name);
    assert.match(css, /@media \(hover: hover\) \{/);
    assert.match(css, /@media \(forced-colors: active\)/);
    assert.match(css, /@media print/);
});

test("accessible: a visible focus ring, a disabled button is dimmed and does not react, a working button hides its label and shows a turning ring", () => {
    assert.match(css, /:focus-visible \{ outline: 2px solid var\(--color-focus\); outline-offset: 3px; \}/);
    assert.match(css, /:disabled, [^{]*\[aria-disabled="true"\] \{ opacity: \.55; \}/);
    assert.match(css, /:hover:not\(:disabled\):not\(\[aria-busy="true"\]\)::before/);
    assert.match(css, /\[aria-busy="true"\] \{ color: transparent !important;/);
    assert.match(css, /\[aria-busy="true"\]::after \{[^}]*border: 2px solid var\(--color-on-accent\)/);
    assert.match(css, /venom-spin \.8s linear infinite/);
});

/* ---- where the tendril goes (pure) ---- */
const calc = () => createPage().load("core/venom-calc.js");
const button = { left: 100, top: 100, width: 200, height: 40 };   // centre (200, 120)

test("the tendril stays in when the cursor is over the button or far from it", () => {
    const p = calc();
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 200, 120).k`), 0, "over the button");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 120, 105).k`), 0, "over its corner");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 300 + 170, 120).k`), 0, "exactly at the end of the range");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 900, 700).k`), 0, "far away");
    assert.equal(p.run(`tendril(null, 1, 1).k`), 0);
    assert.equal(p.run(`tendril({ left: 0, top: 0, width: 0, height: 0 }, 1, 1).k`), 0, "a button that is not on show");
});

test("it points at the cursor and reaches further the closer the cursor comes, stopping short of it", () => {
    const p = calc();
    const at = x => p.run(`tendril(${JSON.stringify(button)}, ${x}, 120)`);
    assert.equal(at(500).angle, 0, "cursor to the right: it points right");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 200, 300).angle`), 90, "below: down");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, -50, 120).angle`), 180, "left");
    assert.equal(p.run(`tendril(${JSON.stringify(button)}, 200, -60).angle`), -90, "above: up");
    const far = at(440), mid = at(380), near = at(320);   // 140, 80 and 20 px from the right edge (x = 300)
    assert.ok(far.k > 0 && mid.k > far.k && near.k > 0, "it is out in all three");
    // how far past the edge it reaches: k * 420 minus the 100px from the centre to that edge
    const out = r => r.k * 420 - 100;
    assert.ok(out(mid) > out(far), "further when the cursor is nearer");
    assert.ok(out(far) < 140 && out(mid) < 80 && out(near) < 20, "it never reaches or passes the cursor: " + [out(far), out(mid), out(near)].map(n => n.toFixed(1)).join(", "));
    assert.ok(out(near) > 8, "but when the cursor is close it is nearly touching it: " + out(near).toFixed(1));
    assert.ok(out(far) > 0 && out(far) < 30, "a far cursor gets only a short stub: " + out(far).toFixed(1));
});

test("it goes from the button's edge in the direction of the cursor, also at a slant, and is never more than fully out", () => {
    const p = calc();
    const slant = p.run(`tendril(${JSON.stringify(button)}, 330, 190)`);   // right and below the button
    assert.ok(slant.angle > 0 && slant.angle < 90);
    assert.ok(slant.k > 0 && slant.k <= 1);
    const big = p.run(`tendril({ left: 0, top: 0, width: 2000, height: 600 }, 2100, 300)`);
    assert.equal(big.k, 1, "capped at its own length");
});

/* ---- the script ---- */
function pagePointer() {
    const p = createPage();
    p.load("core/util.js", "core/venom-calc.js", "core/venom.js");
    p.run(`var handlers = {}; var frames = [];
        document.addEventListener = (type, fn) => { handlers[type] = fn; };
        document.documentElement.addEventListener = (type, fn) => { handlers["root-" + type] = fn; };
        requestAnimationFrame = fn => { frames.push(fn); return frames.length; };`);
    const make = () => {
        const b = p.raw("document.createElement('button')");
        b.dataset = {};
        b.style = { set: {}, setProperty(k, v) { this.set[k] = v; }, removeProperty(k) { delete this.set[k]; } };
        b.closest = () => b;
        b.matches = sel => sel.includes("data-venom") && b.dataset.venom === "off";
        b.disabled = false;
        b.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 40, right: 300, bottom: 140 });
        return b;
    };
    const buttons = [make()];
    p.run("document.querySelectorAll = () => window.__buttons || [];");
    p.raw("window").__buttons = buttons;
    p.run("initVenom()");
    return { p, button: buttons[0], buttons, make };
}
const frame = p => { const fns = p.raw("frames").splice(0); fns.forEach(fn => fn()); };

test("the script reaches for the cursor once a frame: the tendril points and grows as the cursor nears, tucks in when it lands on the button or leaves", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    handlers.pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    handlers.pointermove({ pointerType: "mouse", clientX: 340, clientY: 120 });
    assert.equal(p.raw("frames").length, 1, "two moves, one frame");
    frame(p);
    assert.equal(button.style.set["--ang"], "0.0deg");
    assert.ok(parseFloat(button.style.set["--k"]) > 0, "out");
    assert.equal(button.classList.contains("venom-reaching"), true, "it sways while it is out");

    handlers.pointermove({ pointerType: "mouse", clientX: 200, clientY: 120 });   // onto the button
    frame(p);
    assert.equal(button.style.set["--k"], "0", "no growing on hover: it goes back in");
    assert.equal(button.classList.contains("venom-reaching"), false);
    assert.equal(button.style.set["--vx"], "50.0%", "but the reflection follows the cursor over the surface");

    handlers.pointermove({ pointerType: "mouse", clientX: 360, clientY: 120 });
    frame(p);
    handlers["root-pointerleave"]();   // the cursor leaves the window
    frame(p);
    assert.equal(button.style.set["--k"], "0");
});

test("a button that is disabled, working or switched off never reaches; a finger is not followed", () => {
    const { p, buttons, make } = pagePointer();
    const [first] = buttons;
    const disabled = make(), busy = make(), off = make();
    disabled.disabled = true;
    busy.getAttribute = name => (name === "aria-busy" ? "true" : undefined);
    off.dataset.venom = "off";
    buttons.push(disabled, busy, off);
    const handlers = p.raw("handlers");
    handlers.pointermove({ pointerType: "mouse", clientX: 340, clientY: 120 });
    frame(p);
    assert.ok(first.style.set["--k"], "the normal button reaches");
    for (const other of [disabled, busy, off]) assert.equal(other.style.set["--k"], undefined, "left alone");
    handlers.pointermove({ pointerType: "touch", clientX: 340, clientY: 60 });
    assert.equal(p.raw("frames").length, 0, "a finger has nothing to reach for");
});

test("a press starts the ripple where it landed and wakes the button, and never stops the click; Enter and Space do the same from the centre", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    let stopped = false;
    handlers.pointerdown({ target: button, clientX: 120, clientY: 120, preventDefault() { stopped = true; }, stopPropagation() { stopped = true; } });
    assert.equal(stopped, false, "the event is never stopped, so a form submits as before");
    assert.equal(button.style.set["--rx"], "10.0%");
    assert.equal(button.style.set["--ry"], "50.0%");
    assert.ok(button.classList.contains("venom-pulse") && button.classList.contains("venom-awake"));
    const other = pagePointer();
    other.p.raw("handlers").keydown({ target: other.button, key: "a" });
    assert.equal(other.button.classList.contains("venom-pulse"), false);
    other.p.raw("handlers").keydown({ target: other.button, key: "Enter" });
    assert.equal(other.button.style.set["--rx"], "50.0%");
    assert.equal(other.button.classList.contains("venom-pulse"), true);
    const disabled = pagePointer();
    disabled.button.disabled = true;
    disabled.p.raw("handlers").pointerdown({ target: disabled.button, clientX: 120, clientY: 120 });
    assert.equal(disabled.button.classList.contains("venom-pulse"), false);
});
