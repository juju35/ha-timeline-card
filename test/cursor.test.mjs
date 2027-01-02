// The cursor of the line of time under a real pointer, and its labels, in Chromium (needs `npm run build`; skipped
// without Chromium, but not in CI).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { after, test } from "node:test";

let harness;
let mock;
try {
  harness = await import("../scripts/screenshots/harness.mjs");
  mock = await import("../scripts/screenshots/mock.mjs");
} catch {}
const built = process.env.CI || existsSync(new URL("../dist/ha-timeline-card.js", import.meta.url));
const browser = built ? await harness?.launch().catch((err) => {
  if (process.env.CI) throw err;
  return null;
}) : null;
after(() => browser?.close());

for (const [view, line] of [["episodes", ".track"], ["rooms", ".plot"]]) {
  test(`${view}: the cursor goes where it is dragged, and live at the end; no label over another`, { skip: !browser && "no Chromium or no build" }, async () => {
    const page = await harness.openPage(browser, { theme: "light", width: 420, ws: mock.pageScript() });
    await mock.mount(page, { tag: "timeline-card", ...mock.setup({ scene: "day", config: { view } }), dark: false });
    const card = page.locator("timeline-card");
    const box = await card.locator(line).boundingBox();
    const at = (share) => [box.x + box.width * share, box.y + 32];
    await page.mouse.move(...at(0.9));
    await page.mouse.down();
    await page.mouse.move(...at(0.5), { steps: 4 });
    await page.mouse.up();
    const shown = async () => ({
      replay: await card.evaluate((el) => el._replayAt != null),
      cursor: (await card.locator(`${line} > .cur`).boundingBox()).x - box.x,
      overlaps: await card.evaluate((el) =>
        [...el.shadowRoot.querySelectorAll(".names, .hours")].flatMap((l) => {
          const boxes = [...l.children].filter((n) => n.style.visibility !== "hidden").map((n) => n.getBoundingClientRect()).sort((a, b) => a.left - b.left);
          return boxes.filter((b, i) => i && b.left < boxes[i - 1].right);
        }).length),
    });
    const half = await shown();
    assert.equal(half.replay, true);
    assert.ok(Math.abs(half.cursor - box.width / 2) < 3, `${half.cursor} of ${box.width}`);
    assert.equal(half.overlaps, 0);
    await page.mouse.move(...at(0.5));
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 20, box.y + 32, { steps: 4 });
    await page.mouse.up();
    assert.equal((await shown()).replay, false, "live again");
    await page.close();
  });
}
