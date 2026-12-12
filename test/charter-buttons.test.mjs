// ha-* charter: no filled button. A button is an outline on a see-through face; the active one (a filter picked) has
// an accent outline and accent text, never a tinted fill.
import assert from "node:assert/strict";
import { test } from "node:test";
import { NOW } from "./hass.mjs";
import { load } from "./load.mjs";

const { cards } = load({ now: NOW });
const css = cards["timeline-card"].styles;
const rule = (sel) => css.match(new RegExp(`(?:^|[}\\s])${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";

test("charter: no filled button, outlined text buttons with an 18 px radius", () => {
  for (const sel of [".fp", ".more"]) {
    assert.match(rule(sel), /background: transparent/, sel);
    assert.match(rule(sel), /border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/, sel);
    assert.match(rule(sel), /border-radius: 18px/, sel);
    assert.match(rule(sel), /font-size: 13px; font-weight: 500/, sel);
  }
  for (const sel of [".fp.on", ".fp.fa.on"]) {
    assert.doesNotMatch(rule(sel), /background/, sel);
    assert.match(rule(sel), /border-color: color-mix\(in srgb, var\(--rc-(info|alert)\) 60%, transparent\)/, sel);
  }
});
