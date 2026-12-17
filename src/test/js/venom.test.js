/* The Venom symbiote buttons: css/venom.css (the look), js/core/venom.js (the cursor, the press), the liquid filter in Dashboard.html. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");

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

test("it changes no size: only absolute pseudo-elements, a colour, the corners and a transform-free translate", () => {
    const rules = strip(css).replace(/[^\n]*\[aria-busy="true"\]::after \{[^}]*\}/g, "")   // the working ring has its own small size (components.css gives the same one)
        .replace(/@media \((forced-colors: active)\) \{[^\n]*\n/, "").replace(/@media print \{[^\n]*\n/, "");   // the two fallbacks hide the effect
    assert.doesNotMatch(rules, /\b(width|height|padding|margin|min-width|min-height|font-size|line-height|display|flex|grid)\s*:/, "no box property");
});

test("the surface has the black symbiote's parts: gloss, a moving reflection, a cursor reflection, slow swells, a click ripple; and a living halo", () => {
    assert.match(css, /::before \{[\s\S]*?clip-path: inset\(0 round var\(--venom-radius\)\)/, "the surface is clipped to the corners");
    assert.match(css, /radial-gradient\(circle 90px at var\(--vx\) var\(--vy\)/, "the reflection that follows the cursor");
    assert.match(css, /linear-gradient\(105deg, transparent 38%, rgb\(255 255 255 \/ \.22\) 50%/, "the reflection that moves across");
    assert.match(css, /var\(--venom-r\)[\s\S]*?var\(--venom-ra\)|var\(--venom-ra\)[\s\S]*?var\(--venom-r\)/, "the ripple");
    assert.match(css, /@property --venom-r/);
    assert.match(css, /::after \{[\s\S]*?background: rgb\(0 0 0\)/, "the halo is black");
    assert.match(css, /filter: url\(#venom-liquid\)/, "awake, its edge is distorted by the liquid filter");
});

test("the liquid filter is in the page, with moving noise", () => {
    const html = read("Dashboard.html");
    assert.match(html, /<filter id="venom-liquid"/);
    assert.match(html, /<feTurbulence[\s\S]*?<animate attributeName="baseFrequency"/, "the noise moves, so the edge is alive");
    assert.match(html, /<feDisplacementMap/);
    assert.match(html, /href="css\/venom\.css"/);
});

test("all motion is for people who allow motion; with reduced motion it is a still black button; hover only where there is a pointer; forced colours and print fall back", () => {
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n(?=@media|$)/, "");
    assert.doesNotMatch(strip(outside), /animation:|@keyframes|transition:|translate:/, "no motion outside the guard");
    for (const name of ["venom-swell", "venom-morph", "venom-ripple", "venom-flare", "venom-press", "venom-flow", "venom-spin"]) assert.match(css, new RegExp(`@keyframes ${name}`), name);
    assert.match(css, /@media \(hover: hover\) \{/, "hover effects only for a pointer that can hover");
    assert.match(css, /@media \(forced-colors: active\)/);
    assert.match(css, /@media print/);
});

test("accessible: white text on black, a visible focus ring, a disabled button is dimmed and does not wake, a working button shows its ring", () => {
    assert.match(css, /color: rgb\(255 255 255\) !important/);
    assert.match(css, /:focus-visible \{ outline: 2px solid var\(--color-focus\); outline-offset: 3px; \}/);
    assert.match(css, /:disabled, [^{]*\[aria-disabled="true"\] \{ opacity: \.55; \}/);
    assert.match(css, /:hover:not\(:disabled\):not\(\[aria-busy="true"\]\)::before/, "a disabled or busy button is not woken by hover");
    assert.match(css, /\[aria-busy="true"\]::after \{[^}]*border: 2px solid rgb\(255 255 255\)/, "the working ring is white on black");
    assert.match(css, /venom-spin \.8s linear infinite/);
});

test("a hex colour is never used here, and the theme's own colours are not changed: black and silver on every theme", () => {
    assert.doesNotMatch(strip(css), /#[0-9a-fA-F]{3,8}\b/);
});

/* ---- the script ---- */
function pagePointer() {
    const p = createPage();
    p.load("core/util.js", "core/venom.js");
    const handlers = {};
    p.run(`document.addEventListener = (type, fn) => { handlers[type] = fn; }; var handlers = {}; var frames = []; requestAnimationFrame = fn => { frames.push(fn); return frames.length; };`);
    const button = p.raw("document.createElement('button')");
    button.dataset = {};
    button.style = { set: {}, setProperty(k, v) { this.set[k] = v; }, removeProperty(k) { delete this.set[k]; } };
    button.closest = () => button;
    button.matches = sel => sel.includes("data-venom") && button.dataset.venom === "off";
    button.disabled = false;
    button.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 40 });
    p.run("initVenom()");
    return { p, button };
}

test("the pointer is followed once a frame: the reflection goes to the cursor and the button leans a hair towards it, then lets go", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    handlers.pointermove({ target: button, clientX: 250, clientY: 60, pointerType: "mouse" });
    handlers.pointermove({ target: button, clientX: 260, clientY: 70, pointerType: "mouse" });
    assert.equal(p.run("frames.length"), 1, "two moves, one frame");
    p.run("frames[0]()");
    assert.equal(button.style.set["--vx"], "80.0%");
    assert.equal(button.style.set["--vy"], "50.0%");
    assert.equal(button.style.set["--tx"], "1.8px", "leans towards the pointer");
    assert.ok(Math.abs(parseFloat(button.style.set["--tx"])) <= 3, "never far");
    handlers.pointerout({ target: button, relatedTarget: null });
    assert.equal(button.style.set["--tx"], undefined);
});

test("a press starts the ripple where it landed, wakes the button, and never stops the click; a disabled or switched-off button does nothing; a finger is not followed", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    let stopped = false;
    handlers.pointerdown({ target: button, clientX: 120, clientY: 70, preventDefault() { stopped = true; }, stopPropagation() { stopped = true; } });
    assert.equal(stopped, false, "the event is never stopped, so a form submits as before");
    assert.equal(button.style.set["--rx"], "10.0%");
    assert.equal(button.style.set["--ry"], "50.0%");
    assert.ok(button.classList.contains("venom-pulse") && button.classList.contains("venom-awake"));

    const other = pagePointer();
    other.button.disabled = true;
    other.p.raw("handlers").pointerdown({ target: other.button, clientX: 120, clientY: 70 });
    assert.equal(other.button.classList.contains("venom-pulse"), false, "disabled");
    const off = pagePointer();
    off.button.dataset.venom = "off";
    off.p.raw("handlers").pointerdown({ target: off.button, clientX: 120, clientY: 70 });
    assert.equal(off.button.classList.contains("venom-pulse"), false, "switched off");
    const touch = pagePointer();
    touch.p.raw("handlers").pointermove({ target: touch.button, clientX: 150, clientY: 60, pointerType: "touch" });
    assert.equal(touch.p.run("frames.length"), 0, "touch: nothing to follow");
    touch.p.raw("handlers").pointerdown({ target: touch.button, clientX: 150, clientY: 60 });
    assert.equal(touch.button.classList.contains("venom-awake"), true, "but a touch still wakes it, since there is no hover");
});

test("Enter and Space on a focused button wake it from its centre; other keys do not", () => {
    const { p, button } = pagePointer();
    const handlers = p.raw("handlers");
    handlers.keydown({ target: button, key: "a" });
    assert.equal(button.classList.contains("venom-pulse"), false);
    handlers.keydown({ target: button, key: "Enter" });
    assert.equal(button.style.set["--rx"], "50.0%");
    assert.equal(button.classList.contains("venom-pulse"), true);
});
