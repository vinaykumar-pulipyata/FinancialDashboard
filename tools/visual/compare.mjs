// Compares two captures.  node compare.mjs before before-2 [--max-diff-ratio 0.0001]
// A picture with the same SHA-256 is identical. A different one is compared pixel by pixel (decoded in the cached Chromium, no extra
// package): it still counts as "same" when the size matches and the share of changed pixels is at most --max-diff-ratio (default
// 0.0001 = 0.01%, about 150 pixels of a 1440x900 page: anti-aliasing noise, not a change a person would see).
// --noise L1,L2: two earlier captures of the SAME source; a pixel that differs between them is a pixel the renderer itself cannot hold still (seen at 768px in the
// replay pipeline), so it is left out of the count and reported as "ignored". Exit code 0 = no real difference, 1 = something differs, 2 = nothing to compare.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (name, dflt) => { const i = argv.indexOf("--" + name); return i >= 0 ? argv[i + 1] : dflt; };
const maxRatio = Number(flag("max-diff-ratio", "0.0001"));
const noiseLabels = flag("noise", "").split(",").filter(Boolean);
const [a, b] = argv.filter((x, i) => !x.startsWith("--") && !(argv[i - 1] || "").startsWith("--"));
if (!a || !b) { console.error("Usage: node compare.mjs LABEL_A LABEL_B [--max-diff-ratio 0.0001]"); process.exit(2); }
const load = l => JSON.parse(readFileSync(resolve(here, "out", l, "manifest.json"), "utf8"));
const A = load(a), B = load(b);
if (!Object.keys(A.files).length || !Object.keys(B.files).length) { console.error("A capture has no screenshots: nothing to compare."); process.exit(2); }
const names = [...new Set([...Object.keys(A.files), ...Object.keys(B.files)])].sort();
const identical = [], differ = [], onlyA = [], onlyB = [];
for (const n of names) {
    if (!A.files[n]) onlyB.push(n); else if (!B.files[n]) onlyA.push(n);
    else (A.files[n].sha256 === B.files[n].sha256 ? identical : differ).push(n);
}

const noise = [], real = [];
if (differ.length) {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setContent("<canvas></canvas>");
    for (const n of differ) {
        const pa = readFileSync(resolve(here, "out", a, n)).toString("base64"), pb = readFileSync(resolve(here, "out", b, n)).toString("base64");
        const pn = noiseLabels.length === 2 ? noiseLabels.map(l => readFileSync(resolve(here, "out", l, n)).toString("base64")) : null;
        const r = await page.evaluate(async ([x, y, noise]) => {
            const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/png;base64," + s; });
            const [ia, ib] = [await img(x), await img(y)];
            const nz = noise ? [await img(noise[0]), await img(noise[1])] : null;
            if (ia.width !== ib.width || ia.height !== ib.height) return { sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height], sameSize: false };
            const data = i => { const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, ia.width, ia.height).data; };
            const da = data(ia), db = data(ib);
            const dn = nz ? [data(nz[0]), data(nz[1])] : null; let ignored = 0;
            let count = 0, x0 = ia.width, y0 = ia.height, x1 = 0, y1 = 0;
            for (let p = 0; p < ia.width * ia.height; p++) {
                const k = p * 4;
                if (da[k] !== db[k] || da[k + 1] !== db[k + 1] || da[k + 2] !== db[k + 2]) {
                    if (dn && (dn[0][k] !== dn[1][k] || dn[0][k + 1] !== dn[1][k + 1] || dn[0][k + 2] !== dn[1][k + 2])) { ignored++; continue; }
                    count++; const px = p % ia.width, py = (p / ia.width) | 0;
                    if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
                }
            }
            return { sameSize: true, size: [ia.width, ia.height], count, ignored, bbox: count ? [x0, y0, x1, y1] : null };
        }, [pa, pb, pn]);
        if (r.sameSize) { r.ratio = r.count / (r.size[0] * r.size[1]); (r.ratio <= maxRatio ? noise : real).push({ n, ...r }); }
        else real.push({ n, ...r });
    }
    await browser.close();
}

const describe = r => r.sameSize === false ? `  DIFFERENT SIZE  ${r.n}  ${r.sizeA.join("x")} vs ${r.sizeB.join("x")}` : `  ${r.n}  ${r.count} px (${(r.ratio * 100).toFixed(4)}%) at ${r.bbox ? r.bbox.join(",") : "-"}${r.ignored ? `  [${r.ignored} noise-floor px ignored]` : ""}`;
const lines = [
    `Compare ${a} (${A.createdAt}) with ${b} (${B.createdAt})`,
    `UI source: ${A.staticTreeHash === B.staticTreeHash ? "identical" : "DIFFERENT"} (static folder hash)`,
    `Same clock: ${A.today === B.today ? A.today || "not frozen" : `DIFFERENT (${A.today} / ${B.today})`}; engine ${A.engine} ${A.engineVersion} / ${B.engine} ${B.engineVersion}`,
    `Byte-identical: ${identical.length}   Within tolerance (<= ${(maxRatio * 100).toFixed(4)}% of pixels): ${noise.length}   REAL differences: ${real.length}   Only in ${a}: ${onlyA.length}   Only in ${b}: ${onlyB.length}`,
    ...(noise.length ? ["Noise (tolerated):", ...noise.map(describe)] : []),
    ...(real.length ? ["Real differences:", ...real.map(describe)] : []),
    ...onlyA.map(n => `  only ${a}  ` + n), ...onlyB.map(n => `  only ${b}  ` + n)
];
console.log(lines.join("\n"));
writeFileSync(resolve(here, "out", `compare-${a}-vs-${b}.txt`), lines.join("\n") + "\n");
process.exit(real.length || onlyA.length || onlyB.length ? 1 : 0);
