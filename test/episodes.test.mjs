// The episodes of the day, the rooms and the replay: how the logbook is gathered, and what the card shows of it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { at, LOG, makeHass, NOW, STATES } from "./hass.mjs";
import { fakeNode, load } from "./load.mjs";

const tl = load({ now: NOW });
const json = (v) => JSON.parse(JSON.stringify(v));
const settle = () => new Promise((r) => setTimeout(r, 0));
const PLACES = {
  areas: { living: { name: "Living room" }, hall: { name: "Hallway" }, bed: { name: "Chambre" } },
  entities: {
    "light.living_room": { area_id: "living" },
    "media_player.tv": { area_id: "living" },
    "vacuum.robot": { area_id: "living" },
    "binary_sensor.bedroom_window": { area_id: "bed" },
    "binary_sensor.front_door": { device_id: "dev_door" },
  },
  devices: { dev_door: { area_id: "hall" } },
};
const make = async (config = {}, over = {}) => {
  const card = new tl.cards["timeline-card"]();
  card.attachShadow();
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : fakeNode());
  card.setConfig({ type: "custom:timeline-card", ...config });
  card.hass = makeHass({ ...PLACES, ...over });
  await settle();
  await settle();
  return card;
};
const redraw = (card) => {
  card._sig = null;
  card._render();
  return card.shadowRoot.innerHTML;
};
// The entries the card makes of a logbook.
const itemsOf = async (log, over) => (await make({}, { log, ...over }))._items.items;
const kinds = (list) => json(list.map((e) => [e.kind, e.main.id || e.main.title, e.items.length]));

test("the day in episodes: a return, rooms, a cleaning, a departure, the home waking up", async () => {
  const eps = tl.tlEpisodes(await itemsOf(LOG), NOW);
  assert.deepEqual(kinds(eps), [
    ["return", "person.sam", 3],
    ["room", "binary_sensor.bedroom_window", 1],
    ["room", "light.living_room", 3],
    ["cleaning", "vacuum.robot", 2],
    ["departure", "alarm_control_panel.home", 3],
    ["wake", "automation.morning", 2],
  ]);
  const [, window, light, cleaning] = eps;
  assert.ok(window.ongoing && window.to === NOW, "still open");
  assert.equal(light.since, at(13, 25) * 1000, "on since it was last turned on");
  assert.equal(light.mark, at(13, 25) * 1000, "one mark on the line of time");
  assert.deepEqual([cleaning.ongoing, cleaning.from, cleaning.to], [false, at(10, 0) * 1000, at(10, 41) * 1000]);
  assert.equal(eps.reduce((n, e) => n + e.items.length, 0), LOG.length, "no entry left out");
});

test("an active alert comes first, a cleared one in its place; the same with one person out and one in", async () => {
  const leak = (h, m, state) => ({ when: at(h, m), entity_id: "binary_sensor.kitchen_leak", state });
  const active = tl.tlEpisodes(await itemsOf([leak(9, 0, "on"), ...LOG]), NOW);
  assert.deepEqual([active[0].kind, active[0].ongoing], ["alert", true]);
  const cleared = tl.tlEpisodes(await itemsOf([leak(9, 0, "on"), leak(9, 30, "off"), ...LOG]), NOW);
  const e = cleared.find((x) => x.kind === "alert");
  assert.deepEqual([cleared.indexOf(e), e.ongoing, e.items.length], [4, false, 2]);
  const two = tl.tlEpisodes(
    await itemsOf([
      { when: at(12, 0), entity_id: "person.sam", state: "not_home" },
      { when: at(12, 2), entity_id: "person.alex", state: "home" },
    ]),
    NOW,
  );
  assert.deepEqual(kinds(two), [["return", "person.alex", 1], ["departure", "person.sam", 1]]);
});

test("entries of one room more than 15 minutes apart are two episodes", async () => {
  const on = (h, m, state) => ({ when: at(h, m), entity_id: "light.living_room", state });
  const eps = tl.tlEpisodes(await itemsOf([on(12, 0, "on"), on(12, 10, "off"), on(12, 40, "on"), on(12, 50, "off")]), NOW);
  assert.deepEqual(kinds(eps).map(([k, , n]) => [k, n]), [["room", 2], ["room", 2]]);
});

test("rooms: one line per room, one per person; what was on, and until when", async () => {
  const items = await itemsOf(LOG);
  const lanes = tl.tlLanes(items, "Other");
  assert.deepEqual(json(lanes.map((l) => l.name)), ["Living room", "Other", "Chambre", "Hallway", "Sam"]);
  assert.deepEqual(json(tl.tlSpans(lanes[0].items, NOW)), [
    { from: at(10, 0) * 1000, to: at(10, 41) * 1000, tone: "warm" },
    { from: at(13, 10) * 1000, to: at(13, 20) * 1000, tone: "warm" },
    { from: at(13, 25) * 1000, to: NOW, tone: "warm" },
    { from: at(17, 50) * 1000, to: NOW, tone: "media" },
  ]);
});

test("the place of an episode: its room, else what happened", async () => {
  const eps = tl.tlEpisodes(await itemsOf(LOG), NOW);
  assert.deepEqual(json(eps.map(tl.sceneOf)), [
    { place: "door", person: true },
    { place: "bedroom", open: true },
    { place: "living", lit: true },
    { place: "living", robot: true },
    { place: "outside", person: true },
    { place: "bedroom", lit: true },
  ]);
  const leak = { ...STATES["binary_sensor.kitchen_leak"] };
  const [alert] = tl.tlEpisodes(await itemsOf([{ when: at(9, 0), entity_id: "binary_sensor.kitchen_leak", state: "on" }], { states: { ...STATES, "binary_sensor.kitchen_leak": leak } }), NOW);
  assert.deepEqual(json(tl.sceneOf(alert)), { place: "kitchen", puddle: true });
  assert.deepEqual(json(tl.sceneOf(undefined)), { place: "outside" });
  for (const [name, place] of [["Salon", "living"], ["Kitchen", "kitchen"], ["Schlafzimmer", "bedroom"], ["Salle de bain", "bathroom"], ["Entrée", "door"], ["Jardin", "outside"], ["Bureau", "office"], ["Garage", "garage"], ["Zzz", ""]]) assert.equal(tl.placeOf({ name }), place, name);
  assert.equal(tl.placeOf({ name: "Zzz", icon: "mdi:sofa" }), "living");
  const k = tl.scenePalette(["#ffffff", "#000000", "#c08a5b", "#59402c"], true);
  for (const place of ["door", "outside", "living", "bedroom", "kitchen", "bathroom", "office", "garage"]) assert.doesNotMatch(tl.placeSvg(k, { place, smoke: true }), /undefined|NaN/, place);
});

test("episodes view: the first ones, then the views, the rows of an episode and max_episodes", async () => {
  const card = await make();
  const html = card.shadowRoot.innerHTML;
  assert.equal(html.match(/class="ep /g).length, 4);
  assert.match(html, /<span class="epn">Back home · Sam<\/span>/);
  assert.match(html, /<span class="epf">4 hr 28 min<\/span>/);
  assert.match(html, /class="still"[\s\S]*Bedroom window · 3 hr 31 min/);
  assert.match(html, /<button class="fp vw on" data-v="episodes"/);
  card._opened = html.match(/data-key="(cleaning[^"]+)"/)[1];
  assert.equal(redraw(card).match(/class="ev /g).length, 2, "its two entries");
  assert.equal((await make({ max_episodes: 2 })).shadowRoot.innerHTML.match(/class="ep /g).length, 2);
  assert.doesNotMatch((await make({ show_views: false })).shadowRoot.innerHTML, /class="views"/);
});

test("rooms view: from the configuration or its button, one episode under the lines", async () => {
  const card = await make({ view: "rooms" });
  const html = card.shadowRoot.innerHTML;
  assert.equal(html.match(/class="lane /g).length, 5);
  assert.equal(html.match(/class="ep /g).length, 1);
  assert.match(html, /<span class="en">Chambre<\/span><span class="es">Bedroom window · Open<\/span>/);
  card._view = "episodes";
  assert.match(redraw(card), /class="track"/);
  card.disconnectedCallback();
  assert.match(redraw(card), /class="plot"/, "back to the configured view once left");
});

test("replay: the house at the moment looked at, without another read of the logbook", async () => {
  const card = await make();
  const calls = card._hass.calls.length;
  const target = at(13, 22) * 1000;
  assert.deepEqual(json(tl.tlReplay(card._items.items, target).map((i) => [i.id, i.rawState])), [
    ["light.living_room", "off"],
    ["vacuum.robot", "docked"],
    ["alarm_control_panel.home", "armed_away"],
    ["binary_sensor.front_door", "off"],
  ]);
  card._replayAt = target;
  const html = redraw(card);
  assert.match(html, /<span class="bpt">Replay · 1:22 PM<\/span>/);
  assert.match(html, /Home at 1:22 PM/);
  assert.match(html, /<button class="ep t-warm now" data-key="room-/);
  assert.doesNotMatch(html, /data-id="media_player\.tv"/, "what comes after is not shown");
  card._replayStep(card._items, -1);
  assert.equal(card._replayAt, at(13, 10) * 1000);
  card._replayStep(card._items, -1);
  assert.equal(card._replayAt, at(10, 0) * 1000, "the cleaning");
  card._replayAt = at(17, 46) * 1000;
  card._replayStep(card._items, 1);
  assert.equal(card._replayAt, null, "live after the last episode");
  card._replayToggle(card._items);
  assert.equal(card._playing, true);
  assert.ok(tl.window.intervals.size >= 1);
  card.disconnectedCallback();
  assert.deepEqual([card._playing, card._replayAt], [false, null]);
  assert.equal(card._hass.calls.length, calls);
  assert.doesNotMatch((await make({ show_replay: false })).shadowRoot.innerHTML, /type="range"|data-k="replay-play"/);
});
