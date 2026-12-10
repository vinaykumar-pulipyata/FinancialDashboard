// Pixel check that the refinements leave the 1440x900 pictures of the approved Hybrid unchanged (up to 0.01% of pixels counts as rendering noise, like compare.mjs):  node regress-1440.mjs out/p1-0-1
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const dir = resolve(process.argv[2] || "out/p1-0-1");
const browser = await chromium.launch(); const page = await browser.newPage(); await page.setContent("<canvas></canvas>");
let bad = 0;
for (const theme of ["dark", "light"]) for (const name of ["first-screen", "full"]) for (const v of ["hybrid-r1", "hybrid-r2"]) {
    const a = readFileSync(`${dir}/hybrid/${theme}/1440x900/${name}.png`).toString("base64"), b = readFileSync(`${dir}/${v}/${theme}/1440x900/${name}.png`).toString("base64");
    const r = await page.evaluate(async ([a, b]) => { const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = "data:image/png;base64," + s; });
        const [x, y] = [await load(a), await load(b)]; if (x.width !== y.width || x.height !== y.height) return { sameSize: false, sizes: [x.width, x.height, y.width, y.height] };
        const d = i => { const c = document.createElement("canvas"); c.width = x.width; c.height = x.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, x.width, x.height).data; };
        const p = d(x), q = d(y); let n = 0, max = 0; for (let i = 0; i < p.length; i += 4) { const m = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (m) { n++; if (m > max) max = m; } }
        return { sameSize: true, differingPixels: n, maxChannelDifference: max, total: x.width * x.height }; }, [a, b]);
    const total = r.sameSize ? r.total : 0;
    const verdict = !r.sameSize ? "SIZE DIFFERS" : r.differingPixels === 0 ? "identical" : r.maxChannelDifference <= 1 ? `invisible dither (${r.differingPixels} px, at most 1/255)` : r.differingPixels / r.total <= 0.0001 ? `noise (${r.differingPixels} px = ${(r.differingPixels / r.total * 100).toFixed(4)}%, at most ${r.maxChannelDifference}/255)` : "CHANGED";
    if (verdict === "SIZE DIFFERS" || verdict === "CHANGED") bad++;
    console.log(`${theme.padEnd(5)} ${name.padEnd(12)} hybrid vs ${v.padEnd(10)} ${verdict}`);
}
await browser.close(); process.exit(bad ? 1 : 0);
