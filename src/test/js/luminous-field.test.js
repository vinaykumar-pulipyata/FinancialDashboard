/* P1-2: the ambient field and the four surface tiers. The field is a static, fixed layer behind the page, in Dark and Light only; the tiers are DEFINED here and used by
   no component yet (P1-3 and P1-4 apply them). These tests read the style sheets and the page: what they check is what the browser is given. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { css, own, light, dark, contrast } = require("./theme-vars");

const base = css("base.css");
const components = css("components.css");
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const { stripColorTwins } = require("./css-dark-light");
const read = f => { const text = fs.readFileSync(f, "utf8"); return f.endsWith(".css") ? stripColorTwins(text) : text; };

test("the field is on the page background in Dark, Light and Color (their own token each)", () => {
    assert.match(base, /:root\[data-theme="dark"\] body::before\s*\{\s*background:\s*var\(--field-dark\);\s*\}/);
    assert.match(base, /:root\[data-theme="light"\] body::before\s*\{\s*background:\s*var\(--field-light\);\s*\}/);
    const setsBackground = [...base.matchAll(/([^{}]*)body::before\s*\{[^}]*background\s*:/g)].map(m => m[1].trim());
    assert.deepEqual(setsBackground.map(s => s.replace(/.*(:root\[data-theme="[a-z]+"\]).*/s, "$1")).sort(), [':root[data-theme="color"]', ':root[data-theme="dark"]', ':root[data-theme="light"]']);
    assert.match(base, /:root\[data-theme="color"\] body::before\s*\{\s*background:\s*var\(--field-color\);\s*\}/);
    const shared = base.match(/:root\[data-theme="dark"\] body::before,\s*:root\[data-theme="light"\] body::before\s*\{([^}]*)\}/)[1];
    for (const rule of ["position: fixed", "inset: 0", "z-index: -1", "pointer-events: none"]) assert.ok(shared.includes(rule), rule);
});

test("the field is static: no animation, transition, filter, transform or will-change on it, no keyframes, and no script reaches it", () => {
    const blocks = [...base.matchAll(/body::before\s*\{([^}]*)\}/g)].map(m => m[1]).join(" ");
    assert.doesNotMatch(blocks, /animation|transition|filter|transform|will-change|mix-blend/);
    for (const name of ["--field-dark", "--field-light"]) {
        const value = own.light[name];
        assert.ok(/^radial-gradient\(/.test(value) && !/conic|linear|url\(|animation/.test(value), `${name} is plain radial gradients`);
        assert.ok(!/@keyframes[^{]*field/.test(base + components));
    }
    const scripts = walk(path.join(STATIC, "js")).filter(f => f.endsWith(".js")).map(read).join("\n");
    assert.doesNotMatch(scripts, /--field|body::before|field-dark|field-light/);
});

test("the field is hidden for increased contrast, forced colours and print; reduced motion needs nothing because nothing moves", () => {
    for (const query of ["(prefers-contrast: more)", "(forced-colors: active)", "print"]) {
        const at = base.indexOf("@media " + query); assert.ok(at >= 0, query);
        assert.match(base.slice(at, base.indexOf("}", base.indexOf("}", at) + 1) + 1), /body::before\s*\{\s*display:\s*none\s*!important/);
    }
});

test("the four tiers are defined (and never in the Color theme); T4 never blurs, T1 and T2 blur by the one token, T1 T2 T3 have the lit rim; P1-4 uses T1, T2 and T3 on five components and T4 on none", () => {
    for (const tier of ["tier-glass-hero", "tier-glass-float", "tier-solid-lit", "tier-solid-dense"]) assert.match(components, new RegExp("\\." + tier + "\\s*\\{"), tier);
    const rule = name => components.match(new RegExp("\\." + name + "\\s*\\{([^}]*)\\}"))[1];
    assert.doesNotMatch(rule("tier-solid-dense"), /backdrop-filter|box-shadow:\s*var|glow/);
    assert.doesNotMatch(rule("tier-solid-lit"), /backdrop-filter/);
    const G = ':root:not\\(\\[data-theme="color"\\]\\) ';
    assert.match(components, new RegExp(G + "\\.tier-glass-hero, " + G + "\\.tier-glass-float \\{[^}]*backdrop-filter: blur\\(var\\(--glass-blur\\)\\) saturate\\(var\\(--glass-saturate\\)\\)"));
    assert.match(components, new RegExp(G + "\\.tier-glass-hero::after, " + G + "\\.tier-glass-float::after, " + G + "\\.tier-solid-lit::after \\{[^}]*var\\(--edge-rim\\)"));
    // the Color theme never takes a tier: every tier selector is guarded or Light-only
    const tierCode = components.slice(components.indexOf("P1-4 APPLIES"));
    for (const m of tierCode.matchAll(/(^|[,{}]\s*)([^,{}]*\.tier-[a-z-]+[^,{}]*)/gm)) assert.match(m[2].trim(), /^(:root:not\(\[data-theme="color"\]\) |:root\[data-theme="light"\] )\.tier-|^@/, m[2]);
    const read2 = f => read(path.join(STATIC, f));
    assert.match(read2("Dashboard.html"), /<nav class="side-menu tier-glass-float"/);
    assert.match(read2("Dashboard.html"), /class="reminder-bar tier-glass-hero hidden" id="remindersBar"/);
    assert.match(read2("panels/calendar.html"), /<div class="cal-band tier-glass-hero">/);
    assert.match(read2("panels/workspace.html"), /class="panel ws-card tier-solid-lit" id="wsCard"/);
    assert.match(read2("js/panels/workspace.js"), /classList\.toggle\("tier-solid-lit", view === "calendar"\)/);
    const used = [path.join(STATIC, "Dashboard.html"), ...walk(path.join(STATIC, "panels")), ...walk(path.join(STATIC, "js"))].map(read).join("\n");
    assert.equal((used.match(/tier-glass-float/g) || []).length, 1, "T2: the rail only");
    assert.equal((used.match(/tier-glass-hero/g) || []).length, 2, "T1: the dock and the month band");
    assert.equal((used.match(/tier-solid-lit/g) || []).length, 2, "T3: the Calendar stage (its markup and the toggle that keeps it to the Calendar)");
    assert.doesNotMatch(used, /tier-solid-dense/, "T4 is not applied by a class yet");
});

test("glass has its fallbacks: no backdrop-filter, reduced transparency, increased contrast and forced colours all give a solid surface", () => {
    const section = query => { const at = components.indexOf(query); assert.ok(at >= 0, query); return components.slice(at, components.indexOf("\n}", at)); };
    assert.match(section("@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))"), /\.tier-glass-hero, :root:not\(\[data-theme="color"\]\) \.tier-glass-float \{ background: var\(--color-surface-raised\)/);
    assert.match(section("@media (prefers-reduced-transparency: reduce)"), /background: var\(--color-surface-raised\)[^}]*backdrop-filter: none/);
    assert.match(section("@media (prefers-contrast: more)"), /background: var\(--color-surface-raised\)[^}]*backdrop-filter: none[^}]*var\(--color-control-border\)/);
    const forced = section("@media (forced-colors: active)");
    assert.match(forced, /background: Canvas; border: var\(--border-width\) solid CanvasText; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none/);
    assert.match(forced, /::after \{ display: none; \}/);
});

test("the blur budget: two blur tokens (the surface blur and the softer one for the scrolling dock), never above 24px, and no stylesheet blurs by any other value", () => {
    assert.ok(parseFloat(own.light["--glass-blur"]) <= 24, "--glass-blur is at most 24px");
    assert.ok(parseFloat(own.light["--glass-blur-soft"]) <= parseFloat(own.light["--glass-blur"]), "--glass-blur-soft is the softer one");
    for (const file of fs.readdirSync(path.join(STATIC, "css")).filter(f => f.endsWith(".css"))) {
        const withoutProbe = css(file).replace(/@supports[^{]*\{/g, "{");   // the @supports condition only asks whether blur exists
        for (const m of withoutProbe.matchAll(/blur\(([^)]*\))/g)) assert.ok(/^var\(--glass-blur(-soft)?\)/.test(m[1]), `${file}: blur(${m[1]}`);
    }
});

// ---- contrast of the text that sits directly on the field (the page title and the month line) --------------------------------------------------------------
const lights = field => [...field.matchAll(/radial-gradient\(\s*([\d.]+)vw\s+([\d.]+)vh\s+at\s+(-?[\d.]+)%\s+(-?[\d.]+)%,\s*rgba\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*\),\s*transparent\s+([\d.]+)%\)/g)]
    .map(m => ({ rx: +m[1] / 100, ry: +m[2] / 100, cx: +m[3] / 100, cy: +m[4] / 100, r: +m[5], g: +m[6], b: +m[7], a: +m[8], stop: +m[9] / 100 }));
const hex = ([r, g, b]) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
function backdropAt(field, bg, W, H, x, y) {
    let c = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16));
    for (const l of lights(field).reverse()) {   // the first light listed is the top layer
        const d = Math.hypot((x - l.cx * W) / (l.rx * W), (y - l.cy * H) / (l.ry * H));
        const a = l.a * Math.max(0, 1 - d / l.stop);
        c = [c[0] * (1 - a) + l.r * a, c[1] * (1 - a) + l.g * a, c[2] * (1 - a) + l.b * a];
    }
    return hex(c);
}
for (const [name, theme, field] of [["Dark", dark, "--field-dark"], ["Light", light, "--field-light"]]) {
    test(`${name}: the text that sits directly on the field (title, month line) stays readable (4.5:1) in the header band at every supported size`, () => {
        for (const [W, H] of [[768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
            let worst = { text: 99, text2: 99, muted: 99, accent: 99 };
            for (let y = 0; y <= 140; y += 10) for (let x = 56; x <= W; x += 16) {
                const b = backdropAt(own.light[field], theme["--color-bg"], W, H, x, y);
                worst = { text: Math.min(worst.text, contrast(theme["--color-text"], b)), text2: Math.min(worst.text2, contrast(theme["--color-text-2"], b)),
                    muted: Math.min(worst.muted, contrast(theme["--color-muted"], b)), accent: Math.min(worst.accent, contrast(theme["--color-accent"], b)) };
            }
            for (const [token, value] of Object.entries(worst)) assert.ok(value >= 4.5, `${name} ${W}x${H} ${token}: ${value.toFixed(2)}`);
        }
    });
}

test("the existing cards stay opaque and unchanged: the card and stage surfaces are plain hex colours, not translucent", () => {
    for (const theme of [light, dark]) for (const token of ["--color-surface", "--color-surface-raised", "--color-surface-stage", "--color-surface-cell"]) assert.match(theme[token], /^#[0-9a-f]{6}$/i, token);
    assert.match(base, /\.panel \{[^}]*background: var\(--surface\)/);
});
