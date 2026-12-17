/* The theme effects: snow for Snow, comets for Night, embers for Fire (js/core/theme-effects.js; the movement is in theme-effects-calc.js). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createPage, STATIC } = require("./harness");

const page = () => createPage().load("core/theme-effects-calc.js");
// a repeatable "random": the same numbers each run
const seq = `var seed = 7, rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };`;

test("the number of particles follows the screen's width, never more than the cap and never fewer than eight", () => {
    const p = page();
    assert.equal(p.run("particleCount(320, 20, 77)"), 16);
    assert.equal(p.run("particleCount(1440, 20, 77)"), 72);
    assert.equal(p.run("particleCount(3840, 20, 77)"), 77);
    assert.equal(p.run("particleCount(50, 20, 77)"), 8);
    assert.equal(p.run("SNOW_MAX"), 77, "10% more than the first version (70)");
    assert.equal(p.run("EMBER_MAX"), 34, "30% fewer than 48");
    assert.equal(p.run("particleCount(1440, 39, 34)"), 34, "a wide screen gets the cap");
    assert.equal(p.run("particleCount(800, 39, 34)"), 21, "and a narrower one fewer");
});

test("snowflakes fall, sway round their own column and come back in at the top", () => {
    const p = page();
    const out = p.run(`${seq}
        var flakes = createSnow(1200, 800, rand), n = flakes.length, y0 = flakes.map(f => f.y), wrapped = 0;
        for (var i = 0; i < 4000; i++) { var before = flakes.map(f => f.y); stepSnow(flakes, 16, 1200, 800, i * 16, rand); flakes.forEach((f, k) => { if (f.y < before[k]) wrapped++; }); }
        ({ n, wrapped, inside: flakes.every(f => f.x >= 0 && f.x <= 1200 && f.y > -10 && f.y < 810), swayed: flakes.every(f => Math.abs(f.dx) <= f.sway + 0.001), moved: flakes.some((f, k) => f.y !== y0[k]) })`);
    assert.ok(out.n >= 8);
    assert.ok(out.wrapped > 0, "a flake that leaves the bottom starts again at the top");
    assert.ok(out.inside && out.swayed && out.moved);
});

test("embers rise and fade: invisible when born, brightest in the middle of their climb, gone before the top, then reborn low", () => {
    const p = page();
    const out = p.run(`${seq}
        var e = createEmbers(1000, 700, rand)[0]; e.life = 0; var born = emberAlpha(e); e.life = e.span * 0.3; var mid = emberAlpha(e); e.life = e.span; var end = emberAlpha(e);
        var list = createEmbers(1000, 700, rand), revived = 0;
        for (var i = 0; i < 3000; i++) { var lives = list.map(x => x.life); stepEmbers(list, 16, 1000, 700, i * 16, rand); list.forEach((x, k) => { if (x.life < lives[k]) revived++; }); }
        ({ born, mid, end, revived, low: list.every(x => x.y < 760 && x.y > -20) })`);
    assert.equal(out.born, 0);
    assert.ok(out.mid > 0.5, "visible while climbing");
    assert.equal(out.end, 0);
    assert.ok(out.revived > 0, "a dead ember starts again");
    assert.ok(out.low);
});

test("a comet shower: many comets, up to sixteen at once, all falling down and to the left at nearly the same angle, and leaving", () => {
    const p = page();
    const out = p.run(`${seq}
        var state = createComets(), seen = 0, most = 0, leftward = true, ended = false, now = 0, angles = [];
        for (var i = 0; i < 6000; i++) { now += 16; var had = state.list.length; stepComets(state, 16, 1400, 800, now, rand); if (state.list.length > had) seen++; most = Math.max(most, state.list.length);
            state.list.forEach(c => { if (c.vx >= 0 || c.vy <= 0) leftward = false; angles.push(Math.atan2(c.vy, c.vx) * 180 / Math.PI); }); if (state.list.length < had) ended = true; }
        ({ seen, most, leftward, ended, spread: angles.reduce((a, b) => Math.max(a, b), -999) - angles.reduce((a, b) => Math.min(a, b), 999) })`);
    assert.ok(out.spread <= 13, "nearly parallel, like a shower: " + out.spread.toFixed(1) + " degrees apart at most");
    assert.ok(out.seen >= 200 && out.seen <= 700, "a steady stream: " + out.seen + " in 96 seconds");
    assert.ok(out.most >= 6 && out.most <= 16, "many together, never more than sixteen: " + out.most);
    assert.ok(out.leftward && out.ended);
});

test("a comet fades in, shines and fades out", () => {
    const p = page();
    assert.equal(p.run("cometAlpha({ age: 0, life: 1000 })"), 0);
    assert.ok(p.run("cometAlpha({ age: 500, life: 1000 })") > 0.9);
    assert.equal(p.run("cometAlpha({ age: 1000, life: 1000 })"), 0);
});

test("the canvas is behind every card, click-through, coloured per theme, and hidden for print", () => {
    const sheet = fs.readFileSync(path.join(STATIC, "css/theme-effects.css"), "utf8");
    assert.match(sheet, /\.theme-fx \{[^}]*position: fixed[^}]*z-index: -1[^}]*pointer-events: none/);
    for (const theme of ["light", "dark", "color"]) assert.match(sheet, new RegExp(`data-theme="${theme}"\\] \\.theme-fx \\{ --fx-a`), theme);
    assert.match(sheet, /@media print \{ \.theme-fx \{ display: none; \} \}/);
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    assert.match(html, /href="css\/theme-effects\.css"/);
});

test("nothing moves for a person who asked for less motion or more contrast, or while the tab is hidden; it follows the theme", () => {
    const code = fs.readFileSync(path.join(STATIC, "js/core/theme-effects.js"), "utf8");
    assert.match(code, /!wantsLessMotion\(\) && !window\.matchMedia\("\(prefers-contrast: more\)"\)\.matches && !document\.hidden/);
    assert.match(code, /attributeFilter: \["data-theme"\]/);
    assert.match(code, /EFFECT_OF = \{ light: "snow", dark: "comets", color: "embers" \}/);
});

test("the effects show behind the Calendar: the view card has no backdrop blur, and the stage and the day cells are translucent in Night and Fire as they are in Snow", () => {
    const sheet = fs.readFileSync(path.join(STATIC, "css/theme-effects.css"), "utf8");
    assert.match(sheet, /\.panel\.ws-card[^{]*\{ -webkit-backdrop-filter: none; backdrop-filter: none; \}/);
    for (const theme of ["dark", "color"]) {
        const rule = sheet.match(new RegExp(`:root\\[data-theme="${theme}"\\] \\{ --color-surface-stage: rgba\\([^)]*, (0\\.\\d+)\\); --color-surface-cell: rgba\\([^)]*, (0\\.\\d+)\\)`));
        assert.ok(rule && Number(rule[1]) < 0.8 && Number(rule[2]) < 0.8, theme + " stage and cells let light through");
    }
});

test("the theme buttons carry the theme's own icon: a snowflake for Snow, a moon for Night, a flame for Fire", () => {
    const html = fs.readFileSync(path.join(STATIC, "Dashboard.html"), "utf8");
    for (const [id, icon] of [["light", "snowflake"], ["dark", "moon"], ["color", "flame"]]) assert.match(html, new RegExp(`id="theme-${id}"[\\s\\S]*?<use href="#i-${icon}"`), id);
    const sprite = fs.readFileSync(path.join(STATIC, "panels/icons.html"), "utf8");
    for (const icon of ["snowflake", "flame"]) assert.match(sprite, new RegExp(`<symbol id="i-${icon}"`));
});

test("a snowflake has six arms 60 degrees apart, each with two side branches, and turning it keeps its shape", () => {
    const p = page();
    const lines = p.run("snowflakeLines(10, 0)");
    assert.equal(lines.length, 18, "6 arms x (1 arm + 2 branches)");
    const arms = lines.filter((_, i) => i % 3 === 0);
    assert.ok(arms.every(([, , x, y]) => Math.abs(Math.hypot(x, y) - 10) < 1e-9), "each arm is the full reach");
    const angles = arms.map(([, , x, y]) => Math.round(Math.atan2(y, x) * 180 / Math.PI)).sort((a, b) => a - b);
    assert.deepEqual(angles, [-120, -60, 0, 60, 120, 180]);
    const turned = p.run("snowflakeLines(10, 0.7)");
    assert.ok(turned.every((l, i) => Math.abs(Math.hypot(l[2], l[3]) - Math.hypot(lines[i][2], lines[i][3])) < 1e-9), "turning does not change any length");
    for (let k = 0; k < 6; k++) {   // the branches sit on the arm, 55% of the way out, and are symmetric about it
        const [, , bx1, by1] = lines[k * 3 + 1], [, , bx2, by2] = lines[k * 3 + 2], [mx, my] = lines[k * 3 + 1];
        assert.ok(Math.abs(Math.hypot(mx, my) - 5.5) < 1e-9);
        assert.ok(Math.abs(Math.hypot(bx1 - mx, by1 - my) - Math.hypot(bx2 - mx, by2 - my)) < 1e-9);
    }
});

test("flakes turn slowly, either way, while they fall; the small ones are dots and the larger ones are drawn as snowflakes", () => {
    const p = page();
    const out = p.run(`${seq} var fl = createSnow(1200, 800, rand), r0 = fl.map(f => f.rot); for (var i = 0; i < 100; i++) stepSnow(fl, 16, 1200, 800, i * 16, rand);
        ({ turned: fl.every((f, k) => f.rot !== r0[k]), both: fl.some(f => f.spin > 0) && fl.some(f => f.spin < 0), slow: fl.every(f => Math.abs(f.spin) <= 0.0006), min: SNOWFLAKE_MIN, big: fl.some(f => f.r >= SNOWFLAKE_MIN), small: fl.some(f => f.r < SNOWFLAKE_MIN) })`);
    assert.ok(out.turned && out.both && out.slow);
    assert.ok(out.big && out.small, "a mix of sizes");
    const code = fs.readFileSync(path.join(STATIC, "js/core/theme-effects.js"), "utf8");
    assert.match(code, /snowflakeLines\(f\.r \* 2\.8, f\.rot\)/);
});

test("a flame is one closed teardrop: it starts and ends at its foot, its tip is the height up and leans as asked, and it bulges to both sides", () => {
    const p = page();
    const shape = p.run("flameShape(20, 0)");
    assert.deepEqual(shape.map(s => s[0]), ["M", "C", "C", "C", "C"]);
    assert.deepEqual(shape[0].slice(1), [0, 0], "starts at the foot");
    assert.deepEqual(shape.at(-1).slice(-2), [0, 0], "and ends there, so the outline closes");
    assert.deepEqual(shape[2].slice(-2), [0, -20], "the tip is the height straight up");
    const tilted = p.run("flameShape(20, 4)");
    assert.deepEqual(tilted[2].slice(-2), [4, -20], "the tip leans");
    const xs = shape.flatMap(s => s.slice(1).filter((_, i) => i % 2 === 0));
    assert.ok(Math.max(...xs) - Math.min(...xs) < 20, "narrower than it is tall");
    assert.ok(shape[1][3] < 0, "the left side bulges out to the left");
    assert.ok(shape[3][3] > 0, "and the right side to the right");
});

test("embers have a flicker of their own and the larger ones are drawn as flames with a core, the small ones as sparks", () => {
    const p = page();
    const out = p.run(`${seq} var list = createEmbers(1200, 800, rand); ({ flick: list.every(e => typeof e.flick === "number"), min: EMBER_FLAME_MIN, big: list.some(e => e.r >= EMBER_FLAME_MIN), small: list.some(e => e.r < EMBER_FLAME_MIN) })`);
    assert.ok(out.flick && out.big && out.small, "a mix of flames and sparks");
    const code = fs.readFileSync(path.join(STATIC, "js/core/theme-effects.js"), "utf8");
    assert.doesNotMatch(code.slice(code.indexOf("kind === \"embers\"")), /disc\(x, e\.y - h/, "no round glow round a flame");
    assert.match(code, /flame\(x, e\.y, h, lean, [^)]*\);[^\n]*outer flame/);
    assert.match(code, /flame\(x, e\.y, h \* 0\.55,[^)]*\);[^\n]*core/);
    const sheet = fs.readFileSync(path.join(STATIC, "css/theme-effects.css"), "utf8");
    assert.match(sheet, /data-theme="color"\] \.theme-fx \{[^}]*--fx-c:/, "Fire has a core colour");
});

test("comets fall 40% slower than the first version (0.5 to 1.1 pixels a millisecond became 0.3 to 0.66) and live long enough to cross as far", () => {
    const p = page();
    const out = p.run(`${seq} var s = createComets(), speeds = [], lives = []; for (var i = 0; i < 20000; i++) { stepComets(s, 16, 1400, 800, i * 16, rand); s.list.forEach(c => { speeds.push(c.speed); lives.push(c.life); }); }
        ({ lo: speeds.reduce((a, b) => Math.min(a, b), 9), hi: speeds.reduce((a, b) => Math.max(a, b), 0), shortest: lives.reduce((a, b) => Math.min(a, b), 1e9) })`);
    assert.ok(out.lo >= 0.3 && out.hi <= 0.66 + 1e-9, `speeds ${out.lo} to ${out.hi}`);
    assert.ok(out.shortest >= 2100, "a slower comet stays on longer: " + out.shortest);
});
