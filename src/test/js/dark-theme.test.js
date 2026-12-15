/* The dark theme is colours in CSS, so these tests read the CSS: nothing the light theme defines may be forgotten in the
   dark one, and the text and fills must be readable (WCAG contrast) on the dark surfaces. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { css, block, variables, own, light, dark, colour, contrast } = require("./theme-vars");

/* The colours are design tokens in tokens.css (Light and Dark) and color-theme.css (Color); the older names in base.css point at them.
   theme-vars.js follows every var() to its value, so the assertions below are about what is on the page. */

test("every colour the light theme defines is also defined for the dark theme, unless it is meant to stay the same", () => {
    // fills under white text: the older names are aliases that follow their token, and the token for the dark accent fill is set in the dark block
    const sameInBoth = new Set(["--accent-fill", "--green-fill", "--red-fill", "--color-on-accent", "--color-pos-fill", "--color-neg-fill",
        // P1-1: the same in both themes (set once in the Light block): blur, saturation and the two ambient fields
        "--glass-blur", "--glass-blur-soft", "--glass-saturate", "--field-dark", "--field-light"]);
    const notColours = /^--(space|radius|border-width|font|fw|t|lh|tracking|z|layout|gutter|topbar|bottombar|nav-w|dur|ease|shadow-0|focus-ring|control-h|touch-target)(-|$)/;   // sizes, type and motion: the same in both
    const forgotten = Object.keys(own.light).filter(name => !(name in own.dark) && !sameInBoth.has(name) && !notColours.test(name));
    assert.deepEqual(forgotten, []);
});

test("the text colours are readable on the dark page and card (4.5:1)", () => {
    for (const background of [dark["--bg"], dark["--surface"]]) {
        for (const name of ["--text", "--muted", "--accent", "--green", "--red", "--yellow"]) {
            assert.ok(contrast(dark[name], background) >= 4.5, `${name} ${dark[name]} on ${background}: ${contrast(dark[name], background).toFixed(2)}`);
        }
    }
});

test("fills that carry white text are dark enough for it in every theme (4.5:1)", () => {
    for (const [theme, vars] of [["light", light], ["dark", dark], ["color", colour]]) {
        for (const name of ["--accent-fill", "--green-fill", "--red-fill"]) {
            assert.ok(contrast("#ffffff", vars[name]) >= 4.5, `${theme}: white on ${name} ${vars[name]}: ${contrast("#ffffff", vars[name]).toFixed(2)}`);
        }
    }
});

test("the light theme's own text colours are still readable on its surface", () => {
    for (const name of ["--text", "--muted", "--accent", "--green", "--red"]) {
        assert.ok(contrast(light[name], light["--surface"]) >= 4.5, name);
    }
});

test("the chart colours for the dark theme are the five that passed the data-viz validator on #171d26", () => {
    const palette = variables(block(css("charts.css"), ':root[data-theme="dark"]'));
    assert.equal(dark["--surface"], "#171d26", "the validator was run against this surface");
    assert.equal(dark["--bg"], "#05070a", "the page is the OLED black, darker than the card on purpose");
    assert.deepEqual(["--s0", "--s1", "--s2", "--s3", "--s4"].map(n => palette[n]), ["#2f8cf0", "#e8652d", "#16a87a", "#bf8300", "#e0599a"]);
    for (const name of ["--s0", "--s1", "--s2", "--s3", "--s4"]) assert.ok(contrast(palette[name], dark["--surface"]) >= 3, `${name} against the dark card`);
});

test("the Color theme keeps its text and accent colours readable (4.5:1) and white text on its fill", () => {
    for (const name of ["--text", "--muted", "--accent", "--green", "--red"]) {
        assert.ok(contrast(colour[name], colour["--surface"]) >= 4.5, `${name} ${colour[name]} on the card: ${contrast(colour[name], colour["--surface"]).toFixed(2)}`);
        assert.ok(contrast(colour[name], colour["--bg"]) >= 4.5, `${name} on the page ${colour["--bg"]}: ${contrast(colour[name], colour["--bg"]).toFixed(2)}`);
    }
    assert.ok(contrast("#ffffff", colour["--accent-fill"]) >= 4.5, "white on --accent-fill");
});

test("no style sheet uses a variable that nothing defines", () => {
    const defined = new Set();
    const used = new Set();
    for (const file of fs.readdirSync(path.join(STATIC, "css"))) {
        const text = css(file);
        for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:/g)) defined.add(m[1]);
        for (const m of text.matchAll(/var\((--[a-z0-9-]+)/g)) used.add(m[1]);
    }
    const inScripts = new Set(fs.readdirSync(path.join(STATIC, "js"), { recursive: true }).filter(f => f.endsWith(".js"))
        .flatMap(f => [...fs.readFileSync(path.join(STATIC, "js", f), "utf8").matchAll(/(--[a-z0-9-]+)/g)].map(m => m[1])));
    assert.deepEqual([...used].filter(v => !defined.has(v) && !inScripts.has(v)), []);
});

test("the solid colours that used to be fixed hex values now follow the theme", () => {
    for (const [file, forbidden] of [["net-worth.css", /(stroke|fill):\s*#0a84ff/], ["portfolio-stats.css", /(stroke|fill):\s*#(0a84ff|00a86b)/]]) {
        assert.doesNotMatch(css(file), forbidden, file);
    }
    assert.doesNotMatch(fs.readFileSync(path.join(STATIC, "js", "panels", "net-worth.js"), "utf8"), /"stop-color": "#0a84ff"/);
});

test("the Calendar heatmap steps are the specified light colours, run dim to strong in both themes, and their text is readable (4.5:1)", () => {
    const spec = { e: ["#E5E7EB", "#FEE2E2", "#FCA5A5", "#DC2626", "#991B1B"], i: ["#E5E7EB", "#DCFCE7", "#86EFAC", "#16A34A", "#166534"] };
    for (const side of ["e", "i"]) {
        assert.deepEqual([0, 1, 2, 3, 4].map(n => light[`--heat-${side}${n}`].toUpperCase()), spec[side], `light ${side}`);
        for (const [theme, vars] of [["light", light], ["dark", dark]]) {
            for (let n = 0; n <= 4; n++) {
                const fill = vars[`--heat-${side}${n}`], text = vars[`--heat-${side === "e" ? "et" : "it"}${n}`];
                assert.ok(fill && text, `${theme} step ${n} is defined`);
                assert.ok(contrast(fill, text) >= 4.5, `${theme} ${side}${n} ${fill} with ${text}: ${contrast(fill, text).toFixed(2)}`);
            }
        }
    }
    // dark steps 1 to 4 never go backwards in strength: each is further from the dark page than the one before
    for (const side of ["e", "i"]) {
        const strength = n => contrast(dark[`--heat-${side}${n}`], dark["--bg"]);
        for (let n = 2; n <= 4; n++) assert.ok(strength(n) >= strength(n - 1), `dark ${side}${n} is not stronger than ${side}${n - 1}`);
    }
});
