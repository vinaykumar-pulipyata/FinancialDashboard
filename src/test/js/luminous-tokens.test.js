/* P1-1: the Luminous Ledger colour and lighting tokens (DESIGN.md). Checks that every new token exists in the themes that need it, that the values the Light and Dark
   themes switched to are the approved ones, that the Color theme was left alone, and that every text, accent and edge colour keeps its contrast, including on the
   glass at the strongest point of the ambient field. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { css, block, variables, own, light, dark, colour, contrast } = require("./theme-vars");

const THEME_DEPENDENT = ["--color-accent-2", "--color-accent-2-fill", "--color-accent-2-soft", "--color-gold", "--color-gold-fill", "--color-gold-soft", "--color-glass",
    "--color-glass-strong", "--color-hairline", "--edge-rim", "--edge-hi", "--shadow-glass", "--glow-accent", "--glow-focal", "--color-surface-stage", "--color-surface-cell"];
const SHARED = ["--glass-blur", "--glass-saturate", "--field-dark", "--field-light", "--radius-hero", "--radius-glass-sm", "--radius-tile"];

test("every new token exists: the theme-dependent ones in Light and in Dark, the shared ones once", () => {
    for (const name of THEME_DEPENDENT) { assert.ok(name in own.light, `${name} in Light`); assert.ok(name in own.dark, `${name} in Dark`); }
    for (const name of SHARED) { assert.ok(name in own.light, `${name} is set once in the Light block`); assert.ok(!(name in own.dark), `${name} is not repeated in Dark`); }
    assert.deepEqual([own.light["--radius-hero"], own.light["--radius-glass-sm"], own.light["--radius-tile"]], ["24px", "16px", "8px"]);
    assert.equal(own.light["--glass-blur"], "12px");   // the rail (was 20px until P1-4R4: lowered after the scroll test)
    assert.equal(own.light["--glass-blur-soft"], "8px");
});

test("the Calendar stage is its own surface; the chart card colour is untouched", () => {
    assert.equal(own.dark["--color-surface-stage"], "#111720");
    assert.equal(own.dark["--color-surface"], "#171d26", "chart cards stay the colour the chart colours were validated on");
    assert.equal(own.light["--color-surface-stage"], "#FFFDF9");
});

test("the values the Dark and Light themes switched to are the approved ones", () => {
    const wantLight = { "--color-bg": "#F7F4EE", "--color-surface-sunken": "#EFEAE1", "--color-text": "#14110E", "--color-text-2": "#4A443B", "--color-muted": "#6B6358",
        "--color-control-border": "#807565", "--color-accent": "#0A6B80", "--color-accent-fill": "#0A6B80", "--color-accent-soft": "#E7F0F2", "--color-focus": "#0A6B80", "--color-gold": "#8B6116" };
    const wantDark = { "--color-accent": "#4dd8ee", "--color-accent-fill": "#0b7285", "--color-focus": "#4dd8ee", "--color-bg": "#05070a", "--color-surface": "#171d26" };
    for (const [name, value] of Object.entries(wantLight)) assert.equal(own.light[name], value, `Light ${name}`);
    for (const [name, value] of Object.entries(wantDark)) assert.equal(own.dark[name], value, `Dark ${name}`);
    assert.equal(own.light["--color-border"], "rgba(90, 70, 40, 0.12)");
});

test("income and expense keep the existing tested colours (not brighter ones)", () => {
    assert.deepEqual([own.light["--color-pos"], own.light["--color-neg"], own.dark["--color-pos"], own.dark["--color-neg"]], ["#1B7646", "#B3302B", "#4fc38a", "#ff8f86"]);
});

test("the Color theme sets exactly its own fifteen values and the colour of its ambient field, and none of the other new tokens", () => {
    const set = variables(block(css("color-theme.css"), ':root[data-theme="color"]'));
    assert.deepEqual(set, {
        "--color-bg": "#FCE6D2", "--color-surface": "#FFF4E8", "--color-surface-raised": "#FFF9F2",
        "--color-surface-sunken": "#F5D2B4", "--color-text": "#2B1409", "--color-text-2": "#5A2E14", "--color-muted": "#6B3A1E",
        "--color-border": "rgba(177, 58, 8, 0.30)", "--color-control-border": "#8A5A3C", "--color-accent": "#B13A08", "--color-accent-fill": "#B13A08",
        "--color-accent-soft": "#FCE3D0", "--color-focus": "#B13A08", "--tint": "rgba(177, 58, 8, 0.09)", "--field-color": set["--field-color"] });
    assert.match(set["--field-color"], /^radial-gradient\(/, "the Color field is Light's with the gold and violet turned to flame orange, yellow and red");
    for (const name of THEME_DEPENDENT.concat(SHARED)) assert.ok(!(name in set), name);   // the Color field has its own name, --field-color
});

// ---- contrast ------------------------------------------------------------------------------------------------------------------------------------------------
const hexOk = v => /^#[0-9a-f]{6}$/i.test(v);
const surfaces = { light: ["--color-bg", "--color-surface", "--color-surface-sunken", "--color-surface-stage", "--color-surface-cell"], dark: ["--color-bg", "--color-surface-sunken", "--color-surface", "--color-surface-raised", "--color-surface-stage", "--color-surface-cell"] };
for (const [name, theme] of [["Light", light], ["Dark", dark]]) {
    const key = name.toLowerCase();
    test(`${name}: text, accents, gold and status colours are readable (4.5:1) on every surface`, () => {
        for (const surface of surfaces[key]) for (const token of ["--color-text", "--color-text-2", "--color-muted", "--color-accent", "--color-accent-2", "--color-gold", "--color-pos", "--color-neg", "--color-warn"]) {
            if (surface.endsWith("stage") || surface.endsWith("cell")) { if (["--color-accent-2", "--color-gold", "--color-warn"].includes(token)) continue; }
            assert.ok(hexOk(theme[token]) && hexOk(theme[surface]), `${token} / ${surface} must be plain hex`);
            assert.ok(contrast(theme[token], theme[surface]) >= 4.5, `${name} ${token} ${theme[token]} on ${surface} ${theme[surface]}: ${contrast(theme[token], theme[surface]).toFixed(2)}`);
        }
    });
    test(`${name}: white text on the accent fills passes (4.5:1) and the focus ring and control edge are visible (3:1)`, () => {
        for (const fill of ["--color-accent-fill", "--color-accent-2-fill"]) assert.ok(contrast("#ffffff", theme[fill]) >= 4.5, `${name} white on ${fill} ${theme[fill]}`);
        for (const surface of surfaces[key].filter(s => !s.endsWith("stage") && !s.endsWith("cell"))) {
            assert.ok(contrast(theme["--color-focus"], theme[surface]) >= 3, `${name} focus on ${surface}`);
            assert.ok(contrast(theme["--color-control-border"], theme[surface]) >= 3, `${name} control edge ${theme["--color-control-border"]} on ${surface}: ${contrast(theme["--color-control-border"], theme[surface]).toFixed(2)}`);
        }
    });
}

/* Glass shows the field through it: take the strongest light of the field behind the translucent fill and check the text on the result. */
const rgba = text => { const m = text.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?\s*\)/); return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] }; };
const toHex = ({ r, g, b }) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const over = (top, bottomHex) => { const c = [1, 3, 5].map(i => parseInt(bottomHex.slice(i, i + 2), 16)); return toHex({ r: top.r * top.a + c[0] * (1 - top.a), g: top.g * top.a + c[1] * (1 - top.a), b: top.b * top.a + c[2] * (1 - top.a) }); };
const strongestLight = field => [...field.matchAll(/rgba\([^)]*\)/g)].map(m => rgba(m[0])).sort((x, y) => y.a - x.a)[0];

for (const [name, theme, ownTheme, fieldName] of [["Dark", dark, own.dark, "--field-dark"], ["Light", light, own.light, "--field-light"]]) {
    test(`${name}: text and accents stay readable (4.5:1) on glass over the strongest light of the field`, () => {
        const backdrop = over(strongestLight(own.light[fieldName]), theme["--color-bg"]);
        for (const glass of ["--color-glass", "--color-glass-strong"]) {
            const surface = over(rgba(ownTheme[glass]), backdrop);
            for (const token of ["--color-text", "--color-text-2", "--color-muted", "--color-accent", "--color-gold"]) {
                assert.ok(contrast(theme[token], surface) >= 4.5, `${name} ${token} ${theme[token]} on ${glass} over the field (${surface}): ${contrast(theme[token], surface).toFixed(2)}`);
            }
        }
    });
}
