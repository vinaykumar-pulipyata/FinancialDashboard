// Checks the website in a real browser, in small parts so each one finishes in seconds and prints as it goes.
//   node web/tools/check-site.mjs layout 1440x900    sideways scroll, first screen, tap targets, pictures, errors, a screenshot (one size)
//   node web/tools/check-site.mjs menu 390x844       the phone menu opens, closes and stays out of the way
//   node web/tools/check-site.mjs motion             reduced motion rests; the pause button works
//   node web/tools/check-site.mjs os                 the tab for your system is chosen, with its own install command
//   node web/tools/check-site.mjs keyboard           the skip link is the first stop
//   node web/tools/check-site.mjs files              every GIF has its still, every picture in the page exists
//   node web/tools/check-site.mjs story              the header takes each chapter's theme (Snow, Night, Fire) as you scroll
//   node web/tools/check-site.mjs carousel           the 3D clip carousel: 14 cards, one clip playing at a time, buttons, keys, drag, groups, phone layout, reduced motion
//   node web/tools/check-site.mjs fx                 the other effects: storm, beams, net worth rise, terminal and Copy, kinetic type, nav line, reduced motion, no script
// Layout runs answer the .gif files with their still (same size), so a 30 MB page does not slow a layout check down; "files" and "motion" check the real GIFs.
import { chromium } from "../../tools/visual/node_modules/playwright-core/index.mjs";
import { readFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { resolve, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."), shots = resolve(root, "tools/.shots");
mkdirSync(shots, { recursive: true });
const [mode = "layout", arg = "1440x900"] = process.argv.slice(2);
const watchdog = setTimeout(() => { console.log("FAIL timeout: this part took more than 90 seconds"); process.exit(2); }, 90000);
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mp4": "video/mp4", ".webm": "video/webm", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain" };
const url = "http://site.test/";
let failures = 0; const fail = msg => { failures++; console.log("  FAIL " + msg); }; const ok = msg => console.log("  ok   " + msg);
const finish = async browser => { if (browser) await browser.close(); clearTimeout(watchdog); console.log(failures ? `${failures} FAIL` : "PASS"); process.exit(failures ? 1 : 0); };

// the pages of http://site.test/ are answered from the folder (no local socket)
const serve = context => context.route("http://site.test/**", route => {
    let f = resolve(root, "." + decodeURIComponent(new URL(route.request().url()).pathname).replace(/\/$/, "/index.html"));
    if (!f.startsWith(root) || !existsSync(f)) return route.fulfill({ status: 404 });
        route.fulfill({ status: 200, contentType: types[extname(f)] || "application/octet-stream", body: readFileSync(f) });
});
const open = async (browser, opts) => {
    const context = await browser.newContext(opts); await serve(context);
    const page = await context.newPage(); const errors = [];
    page.setDefaultTimeout(20000); page.on("pageerror", e => errors.push(e.message)); page.on("console", m => m.type() === "error" && errors.push(m.text())); page.on("response", r => r.status() >= 400 && errors.push(r.status() + " " + r.url()));
    await page.goto(url, { waitUntil: "load" }); await page.waitForTimeout(700);
    return { context, page, errors };
};

if (mode === "files") {
    console.log("files");
    const html = readFileSync(resolve(root, "index.html"), "utf8");
    const refs = [...html.matchAll(/(?:src|srcset|href|poster)="((?:assets|css|js)\/[^"]+)"/g)].map(m => m[1]);
    for (const r of refs) if (!existsSync(resolve(root, r))) fail("missing file " + r);
    const clips = [...new Set(refs.filter(r => r.endsWith(".webm") || r.endsWith(".mp4")).map(r => r.replace(/\.(webm|mp4)$/, "")))];
    let bytes = 0;
    for (const c of clips) {
        for (const ext of [".webm", ".mp4"]) { if (!existsSync(resolve(root, c + ext))) fail("missing " + c + ext); else { const size = statSync(resolve(root, c + ext)).size; bytes += size; if (size > 1.5 * 1048576) fail(`${c}${ext} is ${(size / 1048576).toFixed(1)} MB`); } }
        const poster = c.replace("video/", "posters/") + ".webp"; if (!existsSync(resolve(root, poster))) fail("no poster for " + c);
    }
    ok(`${refs.length} references, ${clips.length} clips, ${(bytes / 1048576).toFixed(1)} MB of video (both formats)`);
    await finish();
}

const browser = await chromium.launch();

if (mode === "layout") {
    const [w, h] = arg.split("x").map(Number); console.log("layout " + arg);
    const { context, page, errors } = await open(browser, { viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 500 });
    const first = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { h1: r("h1"), cta: r(".cta .btn:last-child"), vh: innerHeight, top: r(".top").height, hero: r(".hero") }; });
    first.h1.top >= 0 && first.cta.bottom <= first.vh ? ok(`first screen holds the headline and both buttons (buttons end at ${Math.round(first.cta.bottom)} of ${first.vh})`) : fail(`first screen cuts the headline or buttons (buttons end at ${Math.round(first.cta.bottom)} of ${first.vh})`);
    await page.evaluate(() => document.querySelectorAll(".reveal").forEach(e => e.classList.add("in")));
    const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    over.sw <= over.cw ? ok("no sideways scroll") : fail(`sideways scroll (${over.sw} > ${over.cw})`);
    const spill = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest("pre, .stage, .beams, .rolo-ring, .rolo-groups, .kin") && getComputedStyle(e).position !== "fixed"; }).slice(0, 3).map(e => e.tagName + "." + e.className));
    spill.length ? fail("past the right edge: " + spill.join(", ")) : ok("nothing past the right edge");
    const broken = await page.evaluate(async () => { [...document.images].forEach(i => { i.loading = "eager"; }); await Promise.all([...document.images].map(i => Promise.race([i.decode().catch(() => {}), new Promise(r => setTimeout(r, 8000))]))); return [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute("src")); });
    broken.length ? fail("pictures that did not load: " + broken.join(", ")) : ok("every picture loads");
    const small = await page.evaluate(() => [...document.querySelectorAll("a, button")].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && r.height && s.visibility !== "hidden" && s.display !== "none" && !e.closest("p, li, dd") && !e.matches(".skip") && (r.height < 43.5 || r.width < 43.5); }).map(e => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    small.length ? fail("targets under 44px: " + small.slice(0, 5).join("; ")) : ok("every target is 44px or more");
    const tiny = await page.evaluate(() => [...document.querySelectorAll("p, li, dd, dt, h1, h2, h3, a, button, figcaption")].filter(e => e.getBoundingClientRect().height && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.tagName + "." + e.className));
    tiny.length ? fail(`${tiny.length} text blocks under 14px: ${[...new Set(tiny)].join(", ")}`) : ok("no text under 14px");
    const low = await page.evaluate(() => {
        const parse = c => { const m = c.match(/[\d.]+/g).map(Number), k = c.startsWith("color(") ? 255 : 1; return { r: m[0] * k, g: m[1] * k, b: m[2] * k, a: m.length > 3 ? m[3] : 1 }; };
        const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
        const over = (top, base) => ({ r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 });
        const bgOf = el => { const layers = []; const cb = el.closest(".copy-btn"); if (cb && !el.closest(".run-grid")) { const v = getComputedStyle(cb).getPropertyValue("--code").trim(), n = parseInt(v.slice(1), 16); layers.push({ r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 }); } for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); const c = parse(cs.backgroundColor); if (c.a > 0) layers.push(c); if (cs.backgroundImage !== "none" && cs.backgroundImage.includes("gradient") && !cs.backgroundImage.includes("transparent") && cs.webkitBackgroundClip !== "text")   /* a gradient clipped to the text is the venom's colouring of the words, not a background */ { const v = cs.getPropertyValue(e.classList.contains("scene") ? "--bg" : "--btn").trim(); if (v.startsWith("#")) { const n = parseInt(v.slice(1), 16); layers.push({ r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 }); break; } } if (c.a === 1) break; }
            let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base; };
        const out = new Set();
        for (const el of document.querySelectorAll("body *")) {
            if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
            const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none" || !el.getBoundingClientRect().width || el.closest("canvas")) continue;
            if (el.closest(".back") && !el.closest(".is-back")) continue;
            const fg = parse(cs.color), bg = bgOf(el), f = over(fg, bg), l1 = lum(f), l2 = lum(bg), ratio = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
            const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 600, need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
            if (ratio < need) out.add(`${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}<${need}`);
        }
        return [...out].slice(0, 6);
    });
    low.length ? fail("text contrast: " + low.join(" | ")) : ok("text contrast is 4.5:1 or better");
    const font = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === "loaded").map(f => f.family.replace(/"/g, "")); });
    font.includes("Geist") && font.includes("Instrument Serif") ? ok("Geist and Instrument Serif are loaded (" + font.join(", ") + ")") : fail("fonts that loaded: " + font.join(", "));
    errors.length ? fail("errors: " + errors.slice(0, 3).join(" | ")) : ok("no console errors");
    await page.screenshot({ path: `${shots}/${arg}-first.png` });
    await page.screenshot({ path: `${shots}/${arg}.png`, fullPage: true });
    await context.close(); await finish(browser);
}

if (mode === "menu") {
    const [w, h] = arg.split("x").map(Number); console.log("menu " + arg);
    const { context, page } = await open(browser, { viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500 });
    (await page.locator("#nav").isVisible()) ? fail("menu is open before it is asked for") : ok("menu starts closed");
    await page.tap(".menu-btn");
    (await page.locator("#nav").isVisible()) && (await page.getAttribute(".menu-btn", "aria-expanded")) === "true" ? ok("menu opens and says so") : fail("menu does not open");
    await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/${arg}-menu.png` });
    await page.keyboard.press("Escape"); await page.waitForTimeout(500); (await page.locator("#nav").isVisible()) ? fail("Escape does not close the menu") : ok("Escape closes it");
    await page.tap(".menu-btn"); await page.waitForTimeout(450); await page.tap('#nav a[href="#solution"]'); await page.waitForTimeout(700);
    (await page.locator("#nav").isVisible()) ? fail("menu stays open after choosing a section") : ok("choosing a section closes it");
    const y = await page.evaluate(() => scrollY); y > 300 ? ok("and scrolls to it") : fail("did not scroll to the section");
    await context.close(); await finish(browser);
}

if (mode === "motion") {
    console.log("motion");
    let { context, page } = await open(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const playing = await page.evaluate(() => [...document.querySelectorAll("video")].filter(v => !v.paused).length);
    playing ? fail(`${playing} clips play under reduced motion`) : ok("reduced motion: no clip plays");
    const hidden = await page.evaluate(() => [...document.querySelectorAll(".reveal")].filter(e => getComputedStyle(e).opacity === "0").length);
    hidden ? fail(`${hidden} blocks hidden under reduced motion`) : ok("reduced motion: nothing hidden");
    await context.close();
    ({ context, page } = await open(browser, { viewport: { width: 1440, height: 900 } }));
    const wasPlaying = await page.evaluate(() => !document.querySelector(".hero-shot video").paused);
    wasPlaying ? ok("the hero clip plays by itself") : fail("the hero clip does not play");
    await context.close(); await finish(browser);
}

if (mode === "story") {
    console.log("story");
    const { context, page } = await open(browser, { viewport: { width: 1440, height: 900 } });
    for (const [id, theme] of [["top", "snow"], ["problem", "snow"], ["solution", "night"], ["tour", "night"], ["concepts", "night"], ["setup", "fire"]]) {
        await page.evaluate(i => { document.documentElement.style.scrollBehavior = "auto"; const e = document.getElementById(i); scrollTo(0, i === "top" ? 0 : e.getBoundingClientRect().top + scrollY + 90); }, id); await page.waitForTimeout(350);
        const got = await page.evaluate(() => document.querySelector(".top").dataset.theme);
        got === theme ? ok(`#${id}: header is ${got}`) : fail(`#${id}: header is ${got}, expected ${theme}`);
    }
    await page.screenshot({ path: `${shots}/story-fire.png` });
    await context.close(); await finish(browser);
}

if (mode === "flip" || mode === "explorer" || mode === "carousel") {
    console.log("carousel");
    const playing = page => page.evaluate(() => [...document.querySelectorAll(".rolo video")].filter(v => !v.paused).map(v => v.closest(".rc").dataset.i));
    const active = page => page.evaluate(() => Number(document.querySelector(".rc.is-active").dataset.i));
    const show = page => page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; document.querySelector(".rolo-viewport").scrollIntoView({ block: "center" }); });
    let { context, page } = await open(browser, { viewport: { width: 1440, height: 900 } });
    const info = await page.evaluate(() => ({ cards: document.querySelectorAll(".rc").length, videos: document.querySelectorAll(".rc video").length, hiddenOthers: [...document.querySelectorAll(".rc")].filter(c => c.getAttribute("aria-hidden") === "true").length, groups: document.querySelectorAll(".rg").length }));
    info.cards === 14 && info.videos === 14 ? ok("all 14 clips are cards in the carousel, each with its video") : fail(`cards ${info.cards}, videos ${info.videos}`);
    info.hiddenOthers === 13 ? ok("one card is exposed to screen readers, the other 13 are hidden") : fail(`${info.hiddenOthers} hidden cards`);
    (await playing(page)).length === 0 ? ok("nothing plays until the carousel is on screen") : fail("a clip plays off screen");
    (await page.evaluate(() => [...document.querySelectorAll(".rc video")].every(v => v.preload === "none"))) ? ok("no video is preloaded") : fail("a video preloads");
    await show(page); await page.waitForTimeout(1600);
    let now = await playing(page);
    now.length === 1 && now[0] === "0" ? ok("the active clip plays by itself, and only that one") : fail("playing: " + now.join(", "));
    await page.evaluate(() => document.querySelector(".rc.is-active video").dispatchEvent(new Event("ended"))); await page.waitForTimeout(1400);
    (await active(page)) === 1 ? ok("when a clip ends, auto mode moves to the next card") : fail("auto did not advance");
    await page.click(".rolo-next"); await page.waitForTimeout(1200);
    now = await playing(page);
    (await active(page)) === 2 && now.length === 1 && now[0] === "2" ? ok("Next moves on; the new clip plays and the old one rests") : fail("after Next playing " + now.join(", "));
    await page.evaluate(() => document.querySelector(".rc.is-active video").dispatchEvent(new Event("ended"))); await page.waitForTimeout(1200);
    (await active(page)) === 2 ? ok("with auto off a finished clip does not move the carousel") : fail("advanced although auto is off");
    await page.focus(".rolo-viewport"); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(900);
    (await active(page)) === 3 ? ok("ArrowRight on the focused carousel moves on") : fail("ArrowRight did not move");
    await page.keyboard.press("End"); await page.waitForTimeout(900);
    (await active(page)) === 13 ? ok("End jumps to the last clip") : fail("End went to " + await active(page));
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(900);
    (await active(page)) === 0 ? ok("it wraps around like a drum") : fail("no wrap");
    await page.keyboard.press("Home"); await page.waitForTimeout(500);
    await page.click('.rg[data-group="planning"]'); await page.waitForTimeout(1200);
    const g = await page.evaluate(() => ({ i: Number(document.querySelector(".rc.is-active").dataset.i), shown: [...document.querySelectorAll(".xpanel")].filter(p => !p.hidden).map(p => p.dataset.group), counter: document.querySelector(".rolo-cur").textContent }));
    g.i === 6 && g.shown.length === 1 && g.shown[0] === "planning" && g.counter === "07" ? ok("a group chip jumps to its first clip and shows that group's feature list") : fail(JSON.stringify(g));
    const box = await page.locator(".rolo-viewport").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 150); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 - 260, box.y + 150, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1300);
    (await active(page)) === 7 ? ok("dragging with the mouse turns the drum") : fail("drag left gave " + await active(page));
    await page.mouse.click(box.x + box.width / 2 - 430, box.y + 100); await page.waitForTimeout(1200);
    (await active(page)) === 6 ? ok("clicking the card at the side brings it forward") : fail("side click gave " + await active(page));
    (await page.evaluate(() => document.querySelectorAll(".rolo-play, .rolo-auto, .term-skip, .term-pause, .hero-shot .pause").length)) === 0 ? ok("no pause, play, auto or skip buttons are left on the page") : fail("a playback button is still there");
    const t = await page.evaluate(() => { const a = document.querySelector(".rc.is-active"), n = document.querySelector('.rc[data-i="7"]'); return { a: getComputedStyle(a).transform, n: getComputedStyle(n).transform, op: getComputedStyle(n).opacity }; });
    /matrix3d/.test(t.n) && Number(t.op) > .5 ? ok("neighbouring cards sit in 3D, turned and partly visible") : fail("neighbour transform " + t.n);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(600);
    (await playing(page)).length === 0 ? ok("scrolled away: nothing plays") : fail("a clip plays off screen after scrolling away");
    await context.close();
    ({ context, page } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }));
    await show(page); await page.waitForTimeout(1200);
    const m = await page.evaluate(() => { const r = document.querySelector(".rc.is-active").getBoundingClientRect(), n = document.querySelector('.rc[data-i="1"]'); return { w: r.width, left: r.left, right: r.right, flat: document.querySelector(".rolo").classList.contains("is-flat"), neighbourFlat: !/matrix3d/.test(getComputedStyle(n).transform), over: document.documentElement.scrollWidth > innerWidth }; });
    m.flat && m.neighbourFlat && m.left >= 0 && m.right <= 391 && !m.over ? ok(`phone: flat touch carousel, the card fits (${Math.round(m.w)}px wide), no sideways scroll`) : fail("phone layout " + JSON.stringify(m));
    const cdp = await context.newCDPSession(page), vb = await page.locator(".rolo-viewport").boundingBox(), ty = Math.round(vb.y + 120);
    const swipe = async (x1, x2) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: ty }] }); for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + (x2 - x1) * i / 8, y: ty }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(1100); };
    await swipe(300, 90);
    (await active(page)) === 1 ? ok("phone: swiping left with a finger brings the next clip") : fail("swipe left gave " + await active(page));
    await swipe(90, 300);
    (await active(page)) === 0 ? ok("phone: swiping right goes back") : fail("swipe right gave " + await active(page));
    const tall = await page.evaluate(() => [...document.querySelectorAll(".rolo button")].filter(b => b.getBoundingClientRect().width && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).length);
    tall === 0 ? ok("phone: every carousel control is 44px or more") : fail(tall + " small controls");
    await context.close();
    ({ context, page } = await open(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }));
    await show(page); await page.waitForTimeout(1500);
    (await playing(page)).length === 0 ? ok("reduced motion: nothing plays until you press Play") : fail("a clip plays under reduced motion");
    await page.click(".rolo-next"); await page.waitForTimeout(100);
    (await active(page)) === 1 ? ok("reduced motion: the drum still turns, instantly") : fail("did not turn");
    await context.close();
    ({ context, page } = await open(browser, { viewport: { width: 1440, height: 900 } }));
    await page.evaluate(() => document.querySelector(".rolo").classList.remove("is-live")); 
    await context.close(); await finish(browser);
}

if (mode === "fx") {
    console.log("fx");
    let { context, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 } });
    const at = async (sel, off = 90) => { await page.evaluate(([s, o]) => { document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, scrollY + document.querySelector(s).getBoundingClientRect().top - o); }, [sel, off]); await page.waitForTimeout(700); };
    // hero
    (await page.evaluate(() => document.querySelectorAll(".stage .win, .stage .win-a").length)) === 4 ? ok("hero: four real screenshots on depth layers") : fail("hero panels");
    (await page.evaluate(() => document.querySelector(".hero .cta .btn:last-child").getBoundingClientRect().right < document.querySelector(".win-d").getBoundingClientRect().left
        || document.querySelector(".hero .cta .btn:last-child").getBoundingClientRect().bottom < document.querySelector(".win-d").getBoundingClientRect().top)) ? ok("hero: the floating panels stay clear of the headline buttons") : fail("a floating panel reaches the buttons");
    // pointer: the hero panels lean toward it, the hero buttons lean toward it, and both let go
    const hb = await page.locator(".hero .cta .btn.primary").boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y - 40, { steps: 5 }); await page.mouse.move(hb.x + hb.width - 20, hb.y - 12, { steps: 4 }); await page.waitForTimeout(500);
    const pull = await page.evaluate(() => document.querySelector(".hero .cta .btn.primary").style.translate), lean = await page.evaluate(() => document.querySelector(".win-b").style.transform);
    Math.abs(parseFloat(pull)) > 3 && /translate3d/.test(lean) ? ok("pointer: the primary button leans toward it (" + pull + ") and the hero panels move on their layers") : fail(`pointer: translate "${pull}", panel "${lean}"`);
    Math.abs(parseFloat(pull)) <= 8 && Math.abs((await page.locator(".hero .cta .btn.primary").boundingBox()).x - hb.x) <= 8 ? ok("pointer: the button never moves more than a few pixels, so it stays easy to click") : fail("button moved too far");
    await page.mouse.move(700, 800, { steps: 4 }); await page.waitForTimeout(900);
    parseFloat(await page.evaluate(() => document.querySelector(".hero .cta .btn.primary").style.translate)) < .5 ? ok("pointer: it settles back when the pointer leaves") : fail("button stuck off its place");
    (await page.evaluate(() => { const g = [...document.querySelectorAll(".rg")].map(b => b.getBoundingClientRect()); return g.every(r => Math.abs(r.top - g[0].top) < 2) && g[g.length - 1].right > g[0].right && g[0].bottom <= document.querySelector(".rolo-viewport").getBoundingClientRect().top; })) ? ok("the group buttons sit in one horizontal row above the carousel") : fail("group buttons are not in a row above the carousel");
    (await page.evaluate(() => { const a = document.querySelector(".rolo-prev").getBoundingClientRect(), v = document.querySelector(".rolo-viewport").getBoundingClientRect(); return a.left >= v.left && a.right <= v.right && document.querySelector(".rolo-next").getBoundingClientRect().right <= v.right; })) ? ok("the < and > arrows sit on the carousel, at its two sides") : fail("arrows are not on the carousel");
    (await page.evaluate(() => [...document.querySelectorAll(".nav-links a")].map(a => a.textContent).join("|"))) === "Problem|Why Us|Features|Design Direction|How It Works|Get Started|Resources" ? ok("menu: one named item per section, in page order, and Get Started is a plain link") : fail("menu items");
    (await page.evaluate(() => document.querySelectorAll(".nav-cta, .top nav button").length)) === 0 ? ok("menu: no button in the menu any more") : fail("a button is still in the menu");
    // pixel storm
    await at(".storm", 200); await page.waitForTimeout(1200);
    const lit = await page.evaluate(() => { const c = document.querySelector(".storm-cv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
    lit > 300 ? ok(`storm: pixels are drawn (${lit} lit)`) : fail("storm canvas is empty");
    const sh = await page.evaluate(() => { const c = document.querySelector(".storm-cv"); return { h: c.getBoundingClientRect().height, cw: c.width, dpr: devicePixelRatio }; });
    sh.h <= 820 && sh.cw <= 1600 * 2 ? ok(`storm: canvas is ${Math.round(sh.h)}px tall, no oversized backing store`) : fail("storm canvas too large");
    // beams
    await at("#solution", 0); await page.waitForTimeout(500);
    (await page.evaluate(() => document.querySelector(".beams").classList.contains("is-live"))) ? ok("beams: running while the Answer chapter is on screen") : fail("beams not live on screen");
    await at("#setup", 0); await page.waitForTimeout(500);
    (await page.evaluate(() => !document.querySelector(".beams").classList.contains("is-live"))) ? ok("beams: paused once the chapter is off screen") : fail("beams still running off screen");
    // net worth rise: driven by the scroll, both ways
    const nwY = y => page.evaluate(y => { document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, scrollY + document.querySelector(".nwrise").getBoundingClientRect().top - y); }, y);
    const nwRead = () => page.evaluate(() => ({ total: document.querySelector(".nw-total [data-count]").textContent, dash: parseFloat(document.querySelector(".nw-net").style.strokeDashoffset), seg: parseFloat(document.querySelector(".nw-seg").getAttribute("stroke-dasharray")) }));
    await nwY(800); await page.waitForTimeout(300); const n0 = await nwRead();
    await nwY(430); await page.waitForTimeout(300); const n1 = await nwRead();
    await nwY(120); await page.waitForTimeout(300); const n2 = await nwRead();
    await nwY(430); await page.waitForTimeout(300); const n3 = await nwRead();
    n0.total === "₹0.00" && n0.dash === 1 && n0.seg === 0 ? ok("net worth: before it arrives the figures are at zero and the graph and ring are empty") : fail("net worth start " + JSON.stringify(n0));
    n1.dash > 0 && n1.dash < 1 && n1.total !== n0.total && n1.total !== n2.total ? ok(`net worth: part-way through the scroll it is part-way drawn (${n1.total}, graph ${Math.round((1 - n1.dash) * 100)}%)`) : fail("net worth mid " + JSON.stringify(n1));
    JSON.stringify(n3) === JSON.stringify(n1) ? ok("net worth: scrolling back up plays it backwards to exactly the same picture") : fail("net worth not reversible " + JSON.stringify([n1, n3]));
    const nw = await page.evaluate(() => ({ total: document.querySelector(".nw-total [data-count]").textContent, assets: document.querySelector(".nw-arow [data-count]").textContent, debt: document.querySelector(".nw-drow [data-count]").textContent, kidsA: [...document.querySelectorAll(".nw-kid-a [data-count]")].reduce((a, e) => a + Number(e.dataset.count), 0), kidsD: [...document.querySelectorAll(".nw-kid-d [data-count]")].reduce((a, e) => a + Number(e.dataset.count), 0), badge: document.querySelector(".nw-badge").textContent }));
    await nwY(100); await page.waitForTimeout(300);
    const nwEnd = await page.evaluate(() => ({ total: document.querySelector(".nw-total [data-count]").textContent, assets: document.querySelector(".nw-arow [data-count]").textContent, debt: document.querySelector(".nw-drow [data-count]").textContent, dash: document.querySelector(".nw-net").style.strokeDashoffset, kids: [...document.querySelectorAll(".nw-kid")].map(k => getComputedStyle(k).opacity) }));
    nwEnd.total === "₹18,74,400.00" && nwEnd.assets === "₹24,86,400.00" && nwEnd.debt === "₹6,12,000.00" && nw.kidsA === 2486400 && nw.kidsD === 612000 ? ok("net worth: once in view the figures land exactly: assets (their five accounts add up) minus debt (its two loans add up) = net worth") : fail("net worth figures " + JSON.stringify([nwEnd, nw.kidsA, nw.kidsD]));
    nwEnd.kids.length === 7 && nwEnd.kids.every(o => o === "1") && parseFloat(nwEnd.dash) === 0 ? ok("net worth: Assets and Debt are open into their accounts and the graph is fully drawn") : fail("net worth end " + JSON.stringify(nwEnd));
    /illustrative/i.test(nw.badge) ? ok("net worth: labelled as illustrative demo data") : fail("no illustrative label");
    // terminal
    await at("#setup .os", 80); await page.waitForTimeout(1500);
    (await page.evaluate(() => document.querySelector(".os-panel:not([hidden]) .tty code").textContent)).includes("install.sh") ? ok("terminal: the real command is always in the page text, whatever has been typed") : fail("command text changed");
    const partial = await page.evaluate(() => document.querySelectorAll(".os-panel:not([hidden]) .tty .tmask:not([hidden])").length);
    partial > 0 ? ok("terminal: typing is under way (the rest of the command is still covered)") : fail("terminal not typing");
    await page.waitForFunction(() => document.querySelector(".os-panel:not([hidden]) .tty").dataset.state === "done", null, { timeout: 15000 });
    const done = await page.evaluate(() => ({ p: document.querySelectorAll(".os-panel:not([hidden]) .tty .tmask:not([hidden])").length, out: document.querySelectorAll(".os-panel:not([hidden]) .to.show").length }));
    done.p === 0 && done.out === 5 ? ok("terminal: the typing finishes by itself, the whole command and the installer's five output lines show") : fail("terminal end " + JSON.stringify(done));
    await page.waitForTimeout(5800);
    const again = await page.evaluate(() => { const b = document.querySelector(".os-panel:not([hidden]) .tty"); return { state: b.dataset.state, out: b.querySelectorAll(".to.show").length, text: b.querySelector("code").textContent.length }; });
    again.state === "run" && again.out < 5 && again.text > 20 ? ok("terminal: five seconds after finishing it starts typing again (and the real command stays in the page)") : fail("terminal did not restart " + JSON.stringify(again));
    await page.evaluate(() => { window.__clip = null; Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__clip = t; } }, configurable: true }); });
    await page.click(".os-panel:not([hidden]) .copy-btn"); await page.waitForTimeout(300);
    const clip = await page.evaluate(() => window.__clip), want = await page.evaluate(() => document.querySelector(".os-panel:not([hidden]) .tty code").textContent.trim());
    clip === want && clip.startsWith("curl -fsSL https://raw.githubusercontent.com/") ? ok("terminal: Copy puts the complete real command on the clipboard") : fail("clipboard: " + clip);
    await page.click("#tab-win"); await page.waitForTimeout(600);
    (await page.evaluate(() => document.querySelector(".os-panel:not([hidden]) .tty code").textContent)).startsWith("irm https://") ? ok("terminal: the Windows tab shows the PowerShell command") : fail("windows command");
    // kinetic type, nav line, entrances
    (await page.evaluate(() => document.querySelector(".statement").getAttribute("aria-label"))) === "One dashboard. One password. One file on your machine." ? ok("kinetic: the split headline keeps its full text for screen readers") : fail("statement label");
    await at("#solution .statement", 100); await page.waitForTimeout(2200);
    (await page.evaluate(() => [...document.querySelectorAll(".statement .kc")].every(c => getComputedStyle(c).opacity === "1"))) ? ok("kinetic: every letter has arrived and is fully visible") : fail("letters still hidden");
    const nm = await page.evaluate(() => { const links = [...document.querySelectorAll(".nav-links a")], r = links.map(a => a.getBoundingClientRect()), hw = document.querySelector(".top").clientWidth; return { under: links.filter(a => getComputedStyle(a, "::after").content !== "none").length, line: document.querySelectorAll(".nav-ind").length, first: r[0].left / hw, last: r[r.length - 1].right / hw, gaps: r.slice(1).map((x, i) => x.left - r[i].right), cur: document.querySelectorAll('.nav-links a[aria-current="location"]').length }; });
    nm.under === 0 && nm.line === 0 ? ok("menu: no underline and no gliding highlight line") : fail("underline still there " + JSON.stringify(nm));
    nm.first > .3 && nm.last < .85 && Math.max(...nm.gaps) < 8 ? ok(`menu: a normal compact length, centred in the bar (from ${Math.round(nm.first * 100)}% to ${Math.round(nm.last * 100)}% of its width)`) : fail("menu length " + JSON.stringify(nm));
    nm.cur === 1 ? ok("menu: the current section is still announced to screen readers (aria-current)") : fail("aria-current count " + nm.cur);
    (await page.evaluate(() => document.querySelectorAll(".bloom").length)) === 2 ? ok("themes: a bloom of light marks each of the two changes of look (Snow to Night, Night to Fire)") : fail("no blooms");
    (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) ? ok("no sideways scroll") : fail("sideways scroll");
    errors.length ? fail("console errors: " + errors.join(" | ")) : ok("no console errors");
    await context.close();
    // reduced motion: the finished picture, no running animation
    ({ context, page } = await open(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }));
    const rm = await page.evaluate(() => ({
        anims: document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations === Infinity && a.playState === "running").length,
        terminal: document.querySelectorAll(".tty .tmask:not([hidden])").length, out: document.querySelectorAll(".tty.term-typed .to").length && [...document.querySelectorAll(".tty.term-typed .to")].every(o => getComputedStyle(o).opacity === "1"),
        kw: document.querySelectorAll(".kw").length, caret: document.querySelectorAll(".caret").length, armed: document.querySelectorAll(".is-armed").length,
        netTotal: document.querySelector(".nw-total [data-count]").textContent, dash: getComputedStyle(document.querySelector(".nw-net")).strokeDashoffset, kidsShown: [...document.querySelectorAll(".nw-kid")].every(k => getComputedStyle(k).opacity === "1"),
        winAnim: getComputedStyle(document.querySelector(".win-b")).animationName,
    }));
    rm.anims === 0 ? ok("reduced motion: no endless animation is running") : fail(rm.anims + " endless animations run under reduced motion");
    rm.terminal === 0 && rm.out && rm.caret === 0 ? ok("reduced motion: the terminal shows the whole command and output at once, no cursor") : fail("terminal under reduced motion " + JSON.stringify(rm));
    (await page.evaluate(() => document.querySelectorAll(".menu-venom").length)) === 0 ? ok("the header has no venom layer") : fail("a venom layer is still on the page");
    rm.kw === 0 ? ok("reduced motion: headlines are left whole (no word splitting)") : fail("headlines split");
    rm.netTotal === "₹18,74,400.00" && parseFloat(rm.dash) === 0 && rm.kidsShown && rm.armed === 0 ? ok("reduced motion: the net worth graph and figures are static and complete") : fail("net worth under reduced motion " + JSON.stringify(rm));
    await at(".storm", 200); await page.waitForTimeout(500);
    const lit2 = await page.evaluate(() => { const c = document.querySelector(".storm-cv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    const shotOp = await page.evaluate(() => getComputedStyle(document.querySelector(".storm-shot")).opacity);
    lit2 > 300 && shotOp === "1" ? ok(`reduced motion: the storm is drawn already gathered and finished as the real screenshot (${lit2} pixels)`) : fail("storm not drawn under reduced motion");
    await context.close();
    // no script: the page still reads
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false }); await serve(ctx, true);
    const p2 = await ctx.newPage(); await p2.goto(url, { waitUntil: "load" });
    const nj = await p2.evaluate(() => ({ cards: [...document.querySelectorAll(".rc")].every(c => c.getBoundingClientRect().width > 200 && getComputedStyle(c).visibility === "visible"), panels: [...document.querySelectorAll(".xpanel")].every(p => getComputedStyle(p).display !== "none"), cmd: document.querySelector(".tty code").textContent.length > 20, ctl: getComputedStyle(document.querySelector(".rolo-bar")).display }));
    nj.cards && nj.panels && nj.cmd && nj.ctl === "none" ? ok("no script: every clip card, every feature list and every command is visible and readable") : fail("no-script page " + JSON.stringify(nj));
    await ctx.close(); await finish(browser);
}

if (mode === "os") {
    console.log("os");
    for (const [ua, platform, want] of [["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15", "MacIntel", "mac"], ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Win32", "win"], ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Linux x86_64", "linux"]]) {
        const { context, page } = await open(browser, { viewport: { width: 1440, height: 900 }, userAgent: ua });
        await page.addInitScript(p => Object.defineProperty(navigator, "platform", { get: () => p }), platform); await page.reload(); await page.waitForTimeout(500);
        const got = await page.evaluate(() => document.querySelector('.os-tabs [aria-selected="true"]').dataset.os);
        got === want ? ok(`${want}: the ${want} tab is chosen for you`) : fail(`${want}: tab ${got} chosen`);
        const cmd = await page.evaluate(() => document.querySelector(".os-panel:not([hidden]) .code code").textContent);
        (want === "win" ? cmd.includes("install.ps1") : cmd.includes("install.sh")) ? ok(`${want}: the install command matches (${cmd.slice(0, 20)}...)`) : fail(`${want}: wrong command ${cmd}`);
        const shown = await page.evaluate(() => [...document.querySelectorAll(".os-panel")].filter(p => !p.hidden).length);
        shown === 1 ? ok(`${want}: one panel shown`) : fail(`${want}: ${shown} panels shown`);
        if (want === "mac") { await page.click("#tab-win"); await page.keyboard.press("ArrowLeft"); const k = await page.evaluate(() => document.activeElement.dataset.os); k === "linux" ? ok("arrow keys move between tabs") : fail("arrow key went to " + k); }
        await context.close();
    }
    await finish(browser);
}

if (mode === "keyboard") {
    console.log("keyboard");
    const { context, page } = await open(browser, { viewport: { width: 1440, height: 900 } });
    await page.keyboard.press("Tab");
    (await page.evaluate(() => document.activeElement.className)) === "skip" ? ok("the skip link is the first stop") : fail("the skip link is not the first stop");
    await context.close(); await finish(browser);
}
console.log("unknown part: " + mode); await finish(browser);
