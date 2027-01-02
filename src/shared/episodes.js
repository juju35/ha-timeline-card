// ── Episodes ─────────────────────────────────────────────────────────────────
// The entries of the day gathered into episodes: an alert, a return, a departure, a cleaning, the home waking up, and,
// for everything else, what happened in a room. Each one is { kind, from, to, tone, items (newest first), main (the entry
// it is about), ongoing, since (when what is ongoing began), mark (its end on the line of time), room, roomType }.
import { tlOn } from "./timeline.js";

const EP_MIN = 60 * 1000;
// What a return or a departure takes along: entries this long before and after the person or the alarm.
const EP_AROUND = { return: [5 * EP_MIN, 10 * EP_MIN], departure: [10 * EP_MIN, 5 * EP_MIN] };
// Entries of one room further apart than this are two episodes.
const EP_GAP = 15 * EP_MIN;
const EP_WAKE_DOMAINS = new Set(["light", "cover", "media_player", "automation", "script", "scene"]);
const EP_TONES = ["alert", "media", "warm", "open", "ok", "idle"];
// Devices that are on for a while (a sensor or a button is not).
const EP_LASTING = new Set(["light", "switch", "fan", "vacuum", "media_player", "input_boolean", "climate", "humidifier", "lawn_mower"]);

// An entry that lasts until the next one of its entity: open, on, playing, home, in alert.
export const epActive = (i) => {
  if (!i.id || !i.rawState || i.domain === "alarm_control_panel") return i.tone === "alert";
  if (i.cat === "devices") return EP_LASTING.has(i.domain) && i.tone !== "idle";
  return i.cat === "people" ? !["not_home", "unknown", "unavailable"].includes(i.rawState) : i.tone === "open" || i.tone === "alert";
};

const epMake = (kind, items, main, now, last) => {
  const sorted = [...items].sort((a, b) => b.t - a.t);
  // What is still on or open among them: a room stays one mark on the line of time, where its entries are.
  const on = ["alert", "room", "cleaning"].includes(kind) ? sorted.filter((i) => last.get(i.id) === i && epActive(i)) : [];
  const ongoing = on.length > 0;
  const tone = kind === "return" ? "ok" : kind === "departure" ? "open" : EP_TONES.find((t) => sorted.some((i) => i.tone === t));
  return { kind, from: sorted.at(-1).t, to: ongoing ? now : sorted[0].t, mark: ongoing && kind !== "room" ? now : sorted[0].t, since: on.at(-1)?.t, tone, items: sorted, main, ongoing, room: main.room, roomType: main.roomType };
};

// The episodes of `items` (any order) as seen at `now`, the latest first, an alert still active before them all.
export const tlEpisodes = (items, now) => {
  const list = [...items].sort((a, b) => a.t - b.t);
  // The latest entry of each entity: what is still going on.
  const last = new Map(list.filter((i) => i.id).map((i) => [i.id, i]));
  const free = new Set(list);
  const out = [];
  const take = (kind, main, members) => {
    for (const i of members) free.delete(i);
    out.push(epMake(kind, members, main, now, last));
  };
  // From an entry to the one that ends it.
  const until = (start, done) => {
    const own = list.filter((i) => i.id === start.id && i.t >= start.t && free.has(i));
    const end = own.findIndex((i) => i !== start && done(i));
    return end < 0 ? own : own.slice(0, end + 1);
  };

  for (const i of list) if (free.has(i) && i.tone === "alert") take("alert", i, until(i, (x) => x.tone !== "alert"));

  const persons = list.some((i) => i.domain === "person");
  const way = (i) => {
    if (i.domain === "person" || (!persons && i.domain === "device_tracker")) return i.rawState === "home" ? "return" : i.rawState === "not_home" ? "departure" : null;
    return i.domain === "alarm_control_panel" && ["armed_away", "armed_vacation"].includes(i.rawState) ? "departure" : null;
  };
  // A door, a lock, the alarm, another person, and the lights and the media turned on coming in (off going out).
  const along = (kind, i) => {
    if (i.cat === "people") return i.rawState === (kind === "return" ? "home" : "not_home");
    if (i.cat === "openings") return i.domain === "lock" || ["door", "garage_door"].includes(i.deviceClass);
    if (i.domain === "alarm_control_panel") return true;
    return ["light", "media_player"].includes(i.domain) && epActive(i) === (kind === "return");
  };
  for (const i of list) {
    const kind = free.has(i) && way(i);
    if (!kind) continue;
    const [before, after] = EP_AROUND[kind];
    let end = i.t;
    for (const x of list) if (free.has(x) && x.t > end && x.t <= end + after && way(x) === kind) end = x.t;
    const members = list.filter((x) => free.has(x) && x.t >= i.t - before && x.t <= end + after && (way(x) === kind || along(kind, x)));
    take(kind, members.find((x) => x.cat === "people" && way(x) === kind) || i, members);
  }

  for (const i of list) if (free.has(i) && i.domain === "vacuum" && i.rawState === "cleaning") take("cleaning", i, until(i, (x) => ["docked", "idle", "off"].includes(x.rawState)));

  // The first lights, shutters or automations between 4 and 10 in the morning, after three quiet hours.
  const starts = list.filter((i) => EP_WAKE_DOMAINS.has(i.domain) && (epActive(i) || tlOn(i.rawState) || !i.rawState));
  for (const i of starts) {
    const h = new Date(i.t).getHours();
    if (!free.has(i) || h < 4 || h >= 10 || starts.some((x) => x.t < i.t && x.t > i.t - 180 * EP_MIN)) continue;
    take("wake", i, list.filter((x) => free.has(x) && Math.abs(x.t - i.t) <= EP_GAP && (x.cat === "devices" || x.domain === "cover")));
  }

  const open = new Map();
  for (const i of list) {
    if (!free.has(i)) continue;
    const key = i.room || i.id || i.title;
    const run = open.get(key);
    if (run && i.t - run.at(-1).t <= EP_GAP) run.push(i);
    else {
      if (run) take("room", run.at(-1), run);
      open.set(key, [i]);
    }
  }
  for (const run of open.values()) take("room", run.at(-1), run);

  const urgent = (e) => Number(e.kind === "alert" && e.ongoing);
  return out.sort((a, b) => urgent(b) - urgent(a) || b.from - a.from);
};

// What an entity went through: [{ from, to, tone }] for the times it was open, on, home or in alert.
export const tlSpans = (items, now) => {
  const out = [];
  const byId = new Map();
  for (const i of [...items].sort((a, b) => a.t - b.t)) {
    const open = byId.get(i.id);
    if (open && open.tone === i.tone && epActive(i)) continue;
    if (open) open.to = i.t;
    byId.delete(i.id);
    if (!epActive(i)) continue;
    const span = { from: i.t, to: now, tone: i.tone };
    out.push(span);
    byId.set(i.id, span);
  }
  return out;
};

// One lane per room, and one per person; `other` names the one of the entities without a room. By name, so that no line moves when something happens.
export const tlLanes = (items, other) => {
  const lanes = new Map();
  for (const i of [...items].sort((a, b) => b.t - a.t)) {
    if (!i.id || (!i.room && ["automation", "script", "scene"].includes(i.domain))) continue;
    const person = i.cat === "people";
    const key = person ? i.id : i.room || "";
    if (!lanes.has(key)) lanes.set(key, { key, name: person ? i.title : i.room || other, person, items: [] });
    lanes.get(key).items.push(i);
  }
  return [...lanes.values()].sort((a, b) => Number(a.person) - Number(b.person) || Number(!a.key) - Number(!b.key) || a.name.localeCompare(b.name));
};
