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

test("a finger: a tap moves the cursor, a drag sideways too, the page scrolling does not; the keyboard by the minute", { skip: !browser && "no Chromium or no build" }, async () => {
  const page = await harness.openPage(browser, { theme: "light", width: 420, ws: mock.pageScript() });
  await mock.mount(page, { tag: "timeline-card", ...mock.setup({ scene: "day" }), dark: false });
  const out = await page.locator("timeline-card").evaluate(async (el) => {
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const box = el.shadowRoot.querySelector(".scrub").getBoundingClientRect();
    const send = (type, x) => el.shadowRoot.querySelector(".scrub").dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, button: type === "pointermove" ? -1 : 0, pointerType: "touch", clientX: box.left + x, clientY: box.top + 30 }));
    const at = async () => {
      await frames();
      return el._replayAt;
    };
    send("pointerdown", 100);
    send("pointermove", 102);
    send("pointercancel", 102);
    const scrolled = await at();
    send("pointerdown", 100);
    send("pointerup", 100);
    const tapped = await at();
    send("pointerdown", 100);
    send("pointermove", 200);
    send("pointerup", 200);
    return { scrolled, tapped, dragged: await at() };
  });
  assert.equal(out.scrolled ?? null, null);
  assert.ok(out.tapped > 0 && out.dragged > out.tapped);
  await page.locator("timeline-card").evaluate((el) => el.shadowRoot.querySelector(".rslider").focus());
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("timeline-card").evaluate((el) => el._replayAt), out.dragged - 60000);
  await page.close();
});

test("going back in time writes nothing in the lines: only the cursor moves over them", { skip: !browser && "no Chromium or no build" }, async () => {
  for (const view of ["episodes", "rooms"]) {
    const page = await harness.openPage(browser, { theme: "light", width: 420, ws: mock.pageScript() });
    await mock.mount(page, { tag: "timeline-card", ...mock.setup({ scene: "day", config: { view } }), dark: false });
    const out = await page.locator("timeline-card").evaluate(async (el) => {
      const parts = [...el.shadowRoot.querySelectorAll("[data-fixed]")];
      let written = 0;
      const watch = new MutationObserver((list) => (written += list.length));
      for (const part of parts) watch.observe(part, { subtree: true, childList: true, attributes: true, characterData: true });
      const places = new Set();
      for (const t of el._items.range.times) {
        el._replayAt = t;
        el._render();
        await new Promise(requestAnimationFrame);
        places.add(el.shadowRoot.querySelector(".cur").getBoundingClientRect().left);
      }
      return { written, places: places.size, kept: parts.every((n) => n.isConnected && n.children.length), parts: parts.length };
    });
    assert.deepEqual([out.written, out.kept, out.parts], [0, true, 2], view);
    assert.ok(out.places > 5, `${view}: the cursor moved`);
    await page.close();
  }
});
