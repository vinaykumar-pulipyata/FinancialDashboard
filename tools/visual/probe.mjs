// Checks that Playwright can start the cached browsers and take a screenshot. Writes one PNG to the system temp folder.
import { chromium, webkit } from "playwright-core";
import { tmpdir } from "node:os";
import { join } from "node:path";

for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
    try {
        const browser = await type.launch();
        const page = await browser.newPage({ viewport: { width: 400, height: 200 } });
        await page.setContent("<h1 style='font:600 28px serif'>probe 12,34,567.89</h1>");
        const file = join(tmpdir(), `visual-probe-${name}.png`);
        await page.screenshot({ path: file });
        console.log(name, "OK", browser.version(), file);
        await browser.close();
    } catch (e) {
        console.log(name, "FAILED:", String(e.message).split("\n").slice(0, 3).join(" | "));
    }
}
