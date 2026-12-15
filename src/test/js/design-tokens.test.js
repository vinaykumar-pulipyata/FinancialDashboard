/* Phase 1 of the redesign: the design tokens, the fonts and the older names that must keep working. The colours are checked as the
   page sees them (theme-vars.js follows every var()), for Light, Dark and Color. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { STATIC } = require("./harness");
const { css, block, variables, own, light, dark, colour, contrast } = require("./theme-vars");

const themes = [["light", light], ["dark", dark], ["color", colour]];
const read = f => fs.readFileSync(path.join(STATIC, f), "utf8");

test("every older colour name still exists and now points at its design token", () => {
    const aliases = {
        "--bg": "--color-bg", "--surface": "--color-surface", "--text": "--color-text", "--muted": "--color-muted", "--accent": "--color-accent",
        "--border": "--color-border", "--green": "--color-pos", "--red": "--color-neg", "--yellow": "--color-warn",
        "--accent-fill": "--color-accent-fill", "--green-fill": "--color-pos-fill", "--red-fill": "--color-neg-fill",
    };
    for (const [old, token] of Object.entries(aliases)) {
        assert.equal(own.light[old], `var(${token})`, `${old} in the light block`);
        assert.ok(token in own.light, `${token} is defined`);
    }
    for (const old of ["--bg", "--surface", "--text", "--muted", "--accent", "--border", "--green", "--red", "--yellow"]) {
        assert.equal(own.dark[old], aliases[old] && `var(${aliases[old]})`, `${old} in the dark block`);
    }
});

test("the names the chart, track and heatmap styles use are untouched", () => {
    for (const name of ["--series", "--series-div", "--series-value", "--series-invested", "--axis", "--track-from", "--track-to", "--tint",
        "--heat-e0", "--heat-e4", "--heat-et0", "--heat-i0", "--heat-i4", "--heat-it4"]) {
        assert.ok(name in own.light && !own.light[name].startsWith("var("), `${name} keeps its own value`);
    }
});

test("the dark card is the value the dark chart colours were validated against, and the page is the OLED black", () => {
    assert.equal(own.dark["--color-surface"], "#171d26");
    assert.equal(own.dark["--color-bg"], "#05070a");
});

test("text and status colours are readable (4.5:1) on the page and on the card in every theme", () => {
    for (const [theme, vars] of themes) {
        for (const background of ["--color-bg", "--color-surface"]) {
            for (const name of ["--color-text", "--color-text-2", "--color-muted", "--color-accent", "--color-pos", "--color-neg", "--color-warn"]) {
                const ratio = contrast(vars[name], vars[background]);
                assert.ok(ratio >= 4.5, `${theme}: ${name} ${vars[name]} on ${background} ${vars[background]} is ${ratio.toFixed(2)}`);
            }
        }
    }
});

test("the edge of an input is visible (3:1) on the card and the page in every theme", () => {
    for (const [theme, vars] of themes) {
        for (const background of ["--color-bg", "--color-surface"]) {
            const ratio = contrast(vars["--color-control-border"], vars[background]);
            assert.ok(ratio >= 3, `${theme}: control border on ${background} is ${ratio.toFixed(2)}`);
        }
    }
});

test("white text on the solid fills passes (4.5:1) and the focus ring is visible (3:1) in every theme", () => {
    for (const [theme, vars] of themes) {
        for (const name of ["--color-accent-fill", "--color-pos-fill", "--color-neg-fill"]) {
            assert.ok(contrast(vars["--color-on-accent"], vars[name]) >= 4.5, `${theme}: white on ${name} ${vars[name]}`);
        }
        assert.ok(contrast(vars["--color-focus"], vars["--color-surface"]) >= 3, `${theme}: focus ring on the card`);
        assert.ok(contrast(vars["--color-focus"], vars["--color-bg"]) >= 3, `${theme}: focus ring on the page`);
    }
});

test("the account group colours can be seen (3:1) on the card in every theme, and each group has its own", () => {
    for (const [theme, vars] of themes) {
        const groups = Object.keys(vars).filter(n => n.startsWith("--group-"));
        assert.equal(groups.length, 7, "seven groups");
        for (const name of groups) assert.ok(contrast(vars[name], vars["--color-surface"]) >= 3, `${theme}: ${name} ${vars[name]}`);
        assert.equal(new Set(groups.map(n => vars[n])).size, 7, `${theme}: no two groups share a colour`);
    }
});

test("the text on the soft tints (Light and Color) is still readable (4.5:1)", () => {
    for (const [theme, vars] of [["light", light], ["color", colour]]) {
        for (const [text, soft] of [["--color-accent", "--color-accent-soft"], ["--color-pos", "--color-pos-soft"], ["--color-neg", "--color-neg-soft"], ["--color-warn", "--color-warn-soft"]]) {
            const ratio = contrast(vars[text], vars[soft]);
            assert.ok(ratio >= 4.5, `${theme}: ${text} on ${soft} is ${ratio.toFixed(2)}`);
        }
    }
});

test("the type scale has nothing under 12px and the body is 16px on a touch tablet", () => {
    const tokens = variables(block(css("tokens.css"), ":root"));
    for (const name of ["--t-display", "--t-figure", "--t-title", "--t-heading", "--t-body", "--t-caption", "--t-micro"]) assert.ok(name in tokens, name);
    assert.equal(tokens["--t-micro"], "0.75rem", "12px is the floor");
    for (const [name, value] of Object.entries(tokens).filter(([n]) => /^--t-(figure|title|heading|body|caption|micro)$/.test(n))) {
        assert.ok(parseFloat(value) >= 0.75, `${name} ${value}`);
    }
    assert.match(css("tokens.css"), /@media \(pointer: coarse\)\s*\{\s*:root\s*\{[^}]*--t-body:\s*1rem/);
    assert.doesNotMatch(css("tokens.css"), /max-width:\s*\d+px|bottombar/, "no phone rule and no bottom bar: desktop and tablet only");
    assert.equal(variables(block(css("tokens.css"), ":root"))["--layout-max"], "1440px");
});

test("space is a 4px grid named by its size, and radius and shadow steps exist", () => {
    const tokens = variables(block(css("tokens.css"), ":root"));
    const spaces = Object.keys(tokens).filter(n => n.startsWith("--space-"));
    assert.equal(spaces.length, 11);
    for (const name of spaces) assert.equal(tokens[name], name.slice("--space-".length) + "px", name);
    for (const name of ["--radius-inner", "--radius-control", "--radius-card", "--radius-sheet", "--radius-full", "--shadow-0", "--shadow-1", "--shadow-2"]) assert.ok(name in tokens, name);
});

test("the page is set in IBM Plex Sans with tabular figures, and form controls take the page's font", () => {
    const tokens = variables(block(css("tokens.css"), ":root"));
    assert.match(tokens["--font-ui"], /^"IBM Plex Sans", system-ui/);
    assert.match(tokens["--font-serif"], /^"IBM Plex Serif", Georgia/);
    const body = block(css("base.css"), "body");
    assert.match(body, /font-family:\s*var\(--font-ui\)/);
    assert.match(body, /font-variant-numeric:\s*tabular-nums lining-nums/);
    assert.match(css("base.css"), /button, input, select, textarea\s*\{\s*font-family:\s*inherit/);
});

test("every font file fonts.css names exists, is a woff2 file, and the rupee sign and the minus sign are covered", () => {
    const fonts = css("fonts.css");
    const faces = [...fonts.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(m => m[1]);
    assert.equal(faces.length, 8, "Sans 400, 500, 600 and Serif 500, each as latin and latin-ext");
    let bytes = 0;
    for (const face of faces) {
        const file = face.match(/url\("\.\.\/(fonts\/[^"]+)"\)/)[1];
        const data = fs.readFileSync(path.join(STATIC, file));
        bytes += data.length;
        assert.equal(data.subarray(0, 4).toString("latin1"), "wOF2", `${file} is a woff2 file`);
        assert.match(face, /font-display:\s*swap/, `${file}: text shows at once in the fallback font`);
        assert.match(face, /format\("woff2"\)/);
    }
    assert.ok(bytes < 300 * 1024, `the fonts are ${(bytes / 1024).toFixed(0)} KB`);
    const covers = (face, cp) => face.match(/unicode-range:\s*([^;]+);/)[1].split(",").map(r => r.trim().replace("U+", "").split("-").map(h => parseInt(h, 16)))
        .some(([from, to = from]) => cp >= from && cp <= to);
    const ext = faces.filter(f => f.includes("latin-ext")), plain = faces.filter(f => !f.includes("latin-ext"));
    assert.equal(ext.length, 4);
    for (const face of ext) assert.ok(covers(face, 0x20B9), "the rupee sign is in the latin-ext files");
    for (const face of plain) assert.ok(covers(face, 0x2212) && covers(face, 0x30), "digits and the minus sign are in the latin files");
});

test("the fonts are licensed and the page loads them before the style sheets that use them", () => {
    assert.match(read("fonts/LICENSE.txt"), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(read("fonts/LICENSE.txt"), /Copyright © 2017 IBM Corp\. with Reserved Font Name "Plex"/, "IBM's own copyright notice is kept");
    assert.match(read("icons/LICENSE.txt"), /ISC License/);
    const shell = read("Dashboard.html");
    const links = [...shell.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(links.indexOf("css/fonts.css") < links.indexOf("css/tokens.css") && links.indexOf("css/tokens.css") < links.indexOf("css/base.css"), "fonts, tokens, then base");
    const preloads = [...shell.matchAll(/<link rel="preload" href="([^"]+)" as="font" type="font\/woff2" crossorigin>/g)].map(m => m[1]);
    // the two weights every page needs, and the files holding the rupee sign in those weights (amounts are drawn by scripts, so the sign would first show in a fallback font)
    assert.deepEqual(preloads, ["fonts/ibm-plex-sans-latin-400.woff2", "fonts/ibm-plex-sans-latin-600.woff2",
        "fonts/ibm-plex-sans-latin-ext-400.woff2", "fonts/ibm-plex-sans-latin-ext-600.woff2"]);
    for (const file of preloads) assert.ok(css("fonts.css").includes(`../${file}`), `${file} is one the style sheet uses (a preload nothing uses is wasted)`);
});

test("the new style sheets use no transition: all", () => {
    for (const file of ["tokens.css", "fonts.css", "utilities.css", "color-theme.css"]) assert.doesNotMatch(css(file), /transition:\s*all/, file);
});

test("no style sheet asks for a weight the page does not load: 400, 500 and 600 only (a heavier one renders as 600 anyway), with one documented exception", () => {
    const heavy = [];
    for (const file of fs.readdirSync(path.join(STATIC, "css")).filter(f => f.endsWith(".css") && f !== "fonts.css")) {
        for (const m of css(file).matchAll(/([^{}]+)\{([^}]*)\}/g)) {
            if (/font-weight:\s*(?:[7-9]00|bold|bolder)\b/.test(m[2])) heavy.push(`${file}: ${m[1].trim()}`);
        }
    }
    // the arrows in the Ledger-style fold buttons are not in IBM Plex, so a system font draws them and its heavy weight still shows
    assert.deepEqual(heavy, ["ledger.css: .ledger-toggle"]);
});

test("headings, table heads, <b> and <strong> take the one loaded bold (600) instead of the browser's 700", () => {
    assert.match(css("base.css"), /h1, h2, h3, h4, h5, h6, th, b, strong\s*\{\s*font-weight:\s*var\(--fw-semibold\)/);
});

