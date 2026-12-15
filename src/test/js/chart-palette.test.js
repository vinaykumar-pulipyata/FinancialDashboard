/* The twelve chart colours (--s0..--s11 in charts.css) must stay tellable-apart for the slots that sit next to each other in a ring or a
   stack. This repeats the checks of the data-viz palette validator (lightness band, chroma, colour-blind separation, normal-vision
   separation, contrast on the card) so a changed colour fails here. Twelve hues cannot all differ from each other for every reader, which
   is why a category is also named in a table and (when built) given a pattern: DESIGN.md "Financial Visualisation". */
const test = require("node:test");
const assert = require("node:assert/strict");
const { css, block, variables, dark, light, contrast } = require("./theme-vars");

const MACHADO = {
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};
const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = hex => [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
const oklab = ([r, g, b]) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
};
const seen = (hex, kind) => {
    const c = rgb(hex);
    return kind ? MACHADO[kind].map(r => Math.max(0, Math.min(1, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))) : c;
};
const distance = (a, b, kind) => {
    const x = oklab(seen(a, kind)), y = oklab(seen(b, kind));
    return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

const SLOTS = Array.from({ length: 12 }, (_, i) => "--s" + i);
const palettes = {
    dark: { colours: variables(block(css("charts.css"), ':root[data-theme="dark"]')), band: [0.48, 0.67], surface: dark["--surface"] },
    light: { colours: variables(block(css("charts.css"), ".chart-card, .nw-allocation")), band: [0.43, 0.77], surface: light["--surface"] },
};

for (const [theme, { colours, band, surface }] of Object.entries(palettes)) {
    const list = SLOTS.map(name => colours[name]);

    test(`${theme}: all twelve chart colours are defined`, () => {
        assert.ok(list.every(c => /^#[0-9a-f]{6}$/.test(c)), list.join(" "));
    });

    test(`${theme}: every slot is inside the lightness band and has enough chroma to read as a colour, not a grey`, () => {
        list.forEach((hex, i) => {
            const [L, a, b] = oklab(rgb(hex));
            assert.ok(L >= band[0] && L <= band[1], `s${i} ${hex} L ${L.toFixed(3)} is outside ${band}`);
            assert.ok(Math.hypot(a, b) >= 0.1, `s${i} ${hex} chroma ${Math.hypot(a, b).toFixed(3)} is below 0.10`);
        });
    });

    test(`${theme}: neighbouring slots differ for colour-blind readers (8) and for everyone (15)`, () => {
        for (let i = 0; i + 1 < list.length; i++) {
            const cvd = Math.min(distance(list[i], list[i + 1], "protan"), distance(list[i], list[i + 1], "deutan"));
            assert.ok(cvd >= 8, `s${i} ${list[i]} and s${i + 1} ${list[i + 1]}: colour-blind distance ${cvd.toFixed(1)} < 8`);
            const normal = distance(list[i], list[i + 1]);
            assert.ok(normal >= 15, `s${i} ${list[i]} and s${i + 1} ${list[i + 1]}: distance ${normal.toFixed(1)} < 15`);
        }
    });

    test(`${theme}: contrast on the card is at least 3:1, except the two light slots that are documented as needing labels`, () => {
        const low = list.map((hex, i) => (contrast(hex, surface) < 3 ? i : -1)).filter(i => i >= 0);
        assert.deepEqual(low, theme === "light" ? [2, 3] : []);
    });
}
