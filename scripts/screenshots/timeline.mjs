// Renders the timeline cards with a mock logbook and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/timeline.mjs
// The alert stills and their GIFs come from animations.mjs.
import { pair, shoot } from "./harness.mjs";
import { mount, pageScript, setup } from "./mock.mjs";

const REPLAY = new Date(2026, 10, 27, 13, 22).getTime();
const LIST = '[data-k="events"]';
const run = (prefix, tag, shots) => shoot({ prefix, tag, shots, setup, mount, ws: pageScript() });

await run("tl", "timeline-card", [
  ...pair("day", { scene: "day" }),
  // By room (tl-rooms / tl-rooms-dark)
  ...pair("rooms", { scene: "day", config: { view: "rooms" } }),
  // Home Replay, in both views (tl-replay, tl-rooms-replay and their -dark twins)
  ...pair("replay", { scene: "day", replayAt: REPLAY }),
  ...pair("rooms-replay", { scene: "day", replayAt: REPLAY, config: { view: "rooms" } }),
  // The whole list, behind its button (tl-events, tl-filter and their -dark twins)
  ...pair("events", { scene: "day", open: LIST }),
  ...pair("filter", { scene: "day", open: [LIST, '.fp[data-f="openings"]'] }),
  ...pair("empty", { scene: "empty" }),
  ...pair("narrow", { scene: "day", width: 300 }),
]);
await run("tl-mini", "timeline-mini-card", [...pair("day", { scene: "day" }), ...pair("zoom", { scene: "day", zoom: true, open: ".zoom" })]);
