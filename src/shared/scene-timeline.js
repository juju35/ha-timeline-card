// ---------------------------------------------------------------------------
// The picture of the header: the last entries of the day on their line
// ---------------------------------------------------------------------------
import { rcEsc } from "./helpers.js";
import { markAt } from "./scene-banner.js";
import { decorSvg } from "./scene-furniture.js";
import { dotSvg, glowSvg, pathSvg, plantSvg, rectSvg } from "./scene-kit.js";

const TL_COLORS = { ok: "#2e9e44", warm: "#f59e0b", open: "#1e88e5", alert: "#e53935", idle: "#7b8794", media: "#7c4ddb" };

// The entries of the picture, in the order of the day: the last five, an active alert always among them. `big`: the one
// put forward, the alert or the last entry.
// `edge`: the x where the last one ends.
export const headEntries = (items, alertId, edge) => {
  const alert = alertId && items.find((i) => i.id === alertId);
  const big = alert || items[0];
  // Two entries at most after an older alert, so that it stays clear of the header's text.
  const last = [...items.slice(0, items.indexOf(big)).slice(0, 2), ...items.slice(Math.max(0, items.indexOf(big)))].slice(0, 5);
  let x = edge;
  return last.map((e, i) => {
    const r = e === big ? 21 : 15;
    x -= r;
    const at = { x, r, tone: e.tone, icon: e.icon, t: e.t };
    x -= r + 8;
    return at;
  });
};

// The header: the entries on the line of the day, over a quiet entrance hall; the icons and the times are laid over it.
export const timelineScene = (k, { entries, alert, edge }) => {
  const room = decorSvg(k, "hallway", 0, k(0.72, 0.74), null) + (edge < 420 ? plantSvg(k, 434, 0.6) : "");
  const line = rectSvg(196, 32.5, edge - 196, 5, k.t2, 2.5);
  if (!entries.length) return room + line + [164, 124, 84, 44, 4].map((dx) => dotSvg(edge - dx - 13, 35, 13, k.wall, `stroke="${k("#b9c5d1", "#66718c")}" stroke-width="1.8" stroke-dasharray="4 4"`)).join("");
  const discs = entries.map(({ x, r, tone }) => {
    const c = TL_COLORS[tone] || TL_COLORS.idle;
    const glow = tone === "alert" ? `<g class="beacon">${glowSvg(x, 34, 95, c, 0.5, 70)}</g>` : "";
    const shine = pathSvg(`M${x - r * 0.7} ${35 - r * 0.35}a${r * 0.8} ${r * 0.8} 0 0 1 ${r * 1.4} 0`, "none", "#ffffff", 1.6, 'opacity=".35"');
    return [glow, `<g data-from="${x - r - 3}">${dotSvg(x, 37, r + 2.6, "#000", 'opacity=".14"')}${dotSvg(x, 35, r + 2.6, k("#ffffff", "#1b2235"))}${dotSvg(x, 35, r, c)}${shine}</g>`];
  });
  return room + (alert ? discs.map(([glow]) => glow).join("") : "") + line + discs.map(([, disc]) => disc).join("");
};

// The icon and the time of each entry. `time`: how the card writes a time, without the day period (no room for it).
export const timelineMarks = (entries, time) =>
  entries
    .map(({ x, r, icon, t }) => `<ha-icon data-from="${x - r - 3}" icon="${rcEsc(icon)}" style="${markAt(x, 35)};--mdc-icon-size:${Math.round(r * 1.24)}px"></ha-icon><span${r > 15 ? ' class="big"' : ""} data-from="${x - r - 3}" style="${markAt(x, 70)}">${rcEsc(time(t).match(/\d+\D\d+/)?.[0] ?? "")}</span>`)
    .join("");
