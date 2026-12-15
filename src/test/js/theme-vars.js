/* Shared by the tests that read the style sheets' colours (dark-theme.test.js, design-tokens.test.js): the three themes' variables, with
   every var(--other) followed to its value, and the contrast maths. The semantic tokens live in tokens.css (Light and Dark) and
   color-theme.css (Color); base.css holds the older names, which point at them. */
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");

const { stripColorTwins } = require("./css-dark-light");
const css = f => stripColorTwins(fs.readFileSync(path.join(STATIC, "css", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""));   // as they were for Dark and Light (see css-dark-light.js)

function block(source, selector) {
    const start = source.indexOf(selector + " {");
    if (start < 0) throw new Error(`no ${selector} block`);
    return source.slice(start, source.indexOf("}", start));
}
const variables = text => Object.fromEntries([...text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));

/** Every variable that is a plain var(--other) replaced by that variable's value, down the chain. */
function resolved(vars) {
    const value = (name, depth = 0) => {
        const raw = vars[name];
        const m = typeof raw === "string" && raw.match(/^var\((--[a-z0-9-]+)\)$/);
        return m && depth < 10 && m[1] in vars ? value(m[1], depth + 1) : raw;
    };
    return Object.fromEntries(Object.keys(vars).map(name => [name, value(name)]));
}

const base = css("base.css");
const tokens = css("tokens.css");
const colorTheme = css("color-theme.css");

/** What each theme defines itself (not what it inherits): used to check nothing was forgotten in the dark theme. */
const own = {
    light: { ...variables(block(base, ":root")), ...variables(block(tokens, ":root")) },
    dark: { ...variables(block(base, ':root[data-theme="dark"]')), ...variables(block(tokens, ':root[data-theme="dark"]')) },
    color: variables(block(colorTheme, ':root[data-theme="color"]')),
};
/** The whole set a theme has on the page, resolved: Dark and Color start from Light and override it, as the cascade does. */
const light = resolved(own.light);
const dark = resolved({ ...own.light, ...own.dark });
const colour = resolved({ ...own.light, ...own.color });

function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

module.exports = { css, block, variables, resolved, own, light, dark, colour, luminance, contrast };
