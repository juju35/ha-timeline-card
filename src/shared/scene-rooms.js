// ---------------------------------------------------------------------------
// The places of the episodes, in the header and on the episodes' tiles
// ---------------------------------------------------------------------------
// A place is drawn around x 0 (-100 to 100), standing on y 0, 80 high.
import { once } from "./scene-banner.js";
import { countIds, dotSvg, pathSvg, rectSvg, scenePalette, wallFace } from "./scene-kit.js";

// The place an area looks like, from its name (any language the cards speak, French and English first), else its icon.
const PLACE_NAMES = [
  [/salle (de |d.)?(bains?|eau)|bath|douche|shower|\bbad\b|badezimmer|ba[ñn]o|toilet|\bw\.?c\b|ванн|μπάνιο/i, "bathroom"],
  [/cuisine|kitchen|k[üu]che|cocina|cucina|keuken|cozinha|kuchnia|kuchy|kuhinja|кух|κουζίνα|køkken|k[öo]k\b|konyha|virtuve/i, "kitchen"],
  [/chambre|bedroom|schlafzimmer|dormitor|camera|slaapkamer|quarto|sypialnia|lo[žz]nice|sp[áa]l|спал|υπνοδωμάτιο|sovev|sovrum|hálószoba|guļam|nursery|kids?\b|enfant|kinder/i, "bedroom"],
  [/bureau|office|study|b[üu]ro|despacho|ufficio|escrit[óo]rio|biuro|kantoor|kontor|pracov|кабинет|γραφείο/i, "office"],
  [/garage|garaje|carport|atelier|workshop|werkstatt|гараж|γκαράζ/i, "garage"],
  [/entr[ée]e|entrance|entry|foyer|eingang|couloir|hall|corridor|flur|pasillo|ingresso|przedpok|прихож|коридор/i, "door"],
  [/jard[ií][nm]|garden|garten|giardin|\btuin\b|yard|terras|terraz|patio|balc|balk|veranda|pool|piscin|outdoor|ext[ée]rieur|сад|κήπος/i, "outside"],
  [/salon|s[ée]jour|living|lounge|wohnzimmer|\bsala|soggiorno|woonkamer|vardagsrum|stue|гостин|хол|σαλόνι|nappali/i, "living"],
];
const PLACE_ICONS = [
  [/shower|bath|toilet/, "bathroom"],
  [/silverware|stove|fridge|chef|pot-steam|kitchen|countertop/, "kitchen"],
  [/bed|cradle|teddy/, "bedroom"],
  [/desk|laptop|monitor|briefcase/, "office"],
  [/garage|car\b(?!-)|car-(back|side|electric|sports)|hammer|toolbox/, "garage"],
  [/door|coat/, "door"],
  [/tree|flower|grass|sprout|pool|grill/, "outside"],
  [/sofa|television/, "living"],
];
export const placeOf = (area) =>
  area ? (PLACE_NAMES.find(([re]) => re.test(area.name || ""))?.[1] ?? (area.icon && PLACE_ICONS.find(([re]) => re.test(area.icon))?.[1]) ?? "") : "";

const box = (k, x, y, w, h, day, night, r = 0) => rectSvg(x, y, w, h, k(day, night), r);

// A window on the garden, its two leaves opened inwards when `open`.
const sceneWindow = (k, x, y, open) => {
  const frame = k("#ffffff", "#a9b2c6");
  const glass = k("#bfe0f2", "#4a5a86");
  const leaf = (a, b) => pathSvg(`M${a} ${y + 3}L${b} ${y + 7}V${y + 49}L${a} ${y + 43}Z`, frame) + pathSvg(`M${a + (b - a) * 0.2} ${y + 6.500}L${b + (a - b) * 0.2} ${y + 9}V${y + 45}L${a + (b - a) * 0.2} ${y + 41}Z`, glass);
  return [
    rectSvg(x, y, 44, 46, frame, 1),
    box(k, x + 3, y + 3, 38, 40, "#a8d5ef", "#26325c"),
    k(dotSvg(x + 31, y + 13, 5, "#ffe38a"), dotSvg(x + 31, y + 13, 4.5, "#f3ecd2") + dotSvg(x + 12, y + 10, 0.9, "#ffffff") + dotSvg(x + 20, y + 18, 0.7, "#ffffff")),
    pathSvg(`M${x + 3} ${y + 36}Q${x + 16} ${y + 26} ${x + 28} ${y + 33}T${x + 41} ${y + 32}V${y + 43}H${x + 3}Z`, k("#8fbf82", "#35544c")),
    open ? leaf(x + 3, x - 7) + leaf(x + 41, x + 51) : rectSvg(x + 21, y + 3, 2, 40, frame) + rectSvg(x + 3, y + 22, 38, 2, frame),
    rectSvg(x - 4, y + 45, 52, 3.5, frame, 1),
    open ? pathSvg(`M${x + 56} ${y + 16}q7 -5 14 0t14 0M${x + 58} ${y + 25}q6 -4 12 0t12 0`, "none", k("#ffffff", "#8fa0c8"), 2) : "",
  ].join("");
};

const halo = (x, y, r, k) => dotSvg(x, y, r, "#ffe08f", `opacity="${k(0.4, 0.28)}"`);

const floorLamp = (k, x, lit) =>
  [
    lit ? halo(x, -60, 28, k) : "",
    pathSvg(`M${x - 10} -52h20l-5 -16h-10z`, lit ? "#ffd468" : k("#d8cdb8", "#8d8677")),
    box(k, x - 1, -52, 2, 50, "#4b4337", "#2b2721"),
    box(k, x - 8, -3, 16, 3, "#4b4337", "#2b2721", 1.5),
  ].join("");

// A robot vacuum on its rug.
const robot = () =>
  [
    '<ellipse cx="18" cy="-2" rx="38" ry="4.5" fill="#e9d3c1"/><ellipse cx="18" cy="-2" rx="32" ry="3.3" fill="none" stroke="#cf8d6b" stroke-width="1.3"/>',
    rectSvg(3, -10, 30, 6.5, "#2d333b", 3),
    '<ellipse cx="18" cy="-10" rx="15" ry="4.8" fill="#4b545f"/><ellipse cx="18" cy="-11.6" rx="5.5" ry="2" fill="#6c7783"/>',
    dotSvg(7, -9.5, 1.2, "#5fe08a"),
  ].join("");

// Someone seen from the front, a bag in hand, `h` high.
const walker = (x, y, z = 1) =>
  `<g transform="translate(${x} ${y}) scale(${z})">${[
    rectSvg(-5.5, -19, 5, 19, "#39486b", 2),
    rectSvg(1, -19, 5, 19, "#31405f", 2),
    rectSvg(-8, -42, 16, 26, "#d9734e", 6),
    rectSvg(-11, -39, 5, 19, "#c4623f", 2.5),
    rectSvg(7, -39, 5, 17, "#c4623f", 2.5),
    dotSvg(0, -49, 7, "#e9b48d"),
    pathSvg("M-7.5 -49a7.5 7.5 0 0 1 15 0q-3 -4 -7.5 -4t-7.5 4z", "#4b3428"),
    pathSvg("M8 -23h9l1.5 12h-12z", "#4f7d5b"),
    pathSvg("M10 -23q2.5 -6 5 0", "none", "#4f7d5b", 1.5),
  ].join("")}</g>`;

const pottedPlant = (k, x) =>
  [[-9, "#4d8a4f"], [-4, "#63a35c"], [0, "#4d8a4f"], [5, "#63a35c"], [9, "#4d8a4f"]]
    .map(([d, c]) => pathSvg(`M${x} -15Q${x + d} -28 ${x + d * 1.500} ${-34 + Math.abs(d) * 0.9}`, "none", c, 4))
    .join("") + pathSvg(`M${x - 8.500} 0h17l-3 -15h-11z`, k("#b3623f", "#8f4f36"));

const PLACES = {
  // The front door, open on a lit hall when someone comes in.
  door: {
    wall: ["#efe4d2", "#3c4a63", "bricks"],
    x: 0,
    draw: (k, x) => {
      const post = k("#ffffff", "#c9c4cf");
      const lit = k.n || x.person;
      return [
        pottedPlant(k, -53),
        rectSvg(-26, -72, 52, 72, post, 2),
        x.person
          ? [
              rectSvg(-21, -67, 42, 67, "#ffe6ad"),
              rectSvg(4, -58, 13, 17, "#c98b55", 1) + rectSvg(6, -56, 9, 13, "#8fc0c9"),
              rectSvg(-19, -30, 14, 3, "#a8683c") + rectSvg(-17, -27, 2, 27, "#a8683c") + rectSvg(-9, -27, 2, 27, "#a8683c"),
              dotSvg(-12, -35, 4.5, "#6fa35c") + dotSvg(-9, -38, 3.5, "#83b76d"),
              pathSvg("M21 -67L36 -62V4L21 0z", "#2f7a86") + pathSvg("M24 -58L33 -55V-34L24 -36zM24 -29L33 -27V-6L24 -8z", "#3f93a0") + dotSvg(33.5, -30, 1.4, "#f5d98d"),
              walker(-3, 0),
            ].join("")
          : rectSvg(-21, -67, 42, 67, "#2f7a86") + [-61, -32].map((y) => rectSvg(-15, y, 12.5, 23, "#3f93a0", 1) + rectSvg(2.5, y, 12.5, 23, "#3f93a0", 1)).join("") + dotSvg(16.5, -34, 1.7, "#f5d98d"),
        lit ? halo(-38, -56, 17, k) : "",
        box(k, -42, -62, 8, 12, "#4a5063", "#33384a", 2) + rectSvg(-40.5, -60, 5, 8, lit ? "#ffe08f" : "#c9d3de", 1) + pathSvg("M-44 -62h12l-6 -5z", k("#4a5063", "#33384a")),
        rectSvg(-30, -3, 66, 3, k("#b9b2a6", "#7d7a8a")),
      ].join("");
    },
  },
  // The house seen from its garden; whoever leaves walks down the path.
  outside: {
    wall: ["#cfe6f5", "#1f2b4d", "sky"],
    x: 6,
    draw: (k, x) => {
      const wall = k("#f7efe2", "#8d8597");
      const roof = k("#b5573f", "#4a3550");
      const edge = k("#c96a50", "#5d4564");
      const frame = k("#ffffff", "#5c5468");
      const pane = k("#a9cfe4", "#ffd777");
      const tree = (tx, z) => `<g transform="translate(${tx} -3) scale(${z})">${box(k, -1.6, -12, 3.2, 12, "#8a6244", "#5b4536")}${[[0, -20, 11], [-7, -14, 7.5], [7.5, -14, 7]].map(([cx, cy, r]) => dotSvg(cx, cy, r, k("#5d9a55", "#2c4440"))).join("")}${dotSvg(-3, -23, 6, k("#78b267", "#38574c"))}</g>`;
      return [
        k(dotSvg(-62, -58, 9, "#ffdf7a"), dotSvg(-62, -58, 7, "#f3ecd2")),
        pathSvg("M-152 -18Q-90 -38 -20 -26T104 -28V0H-152Z", k("#b9d6c4", "#39405f")),
        pathSvg("M-152 -6Q-70 -16 0 -9T104 -11V0H-152Z", k("#8fbd7c", "#2f4a48")),
        tree(-62, 0.95) + tree(84, 1.15),
        `<g transform="translate(-34 -3)">${[
          rectSvg(0, -34, 74, 34, wall) + box(k, 74, -26, 26, 26, "#e6d9c4", "#756d80"),
          box(k, 54, -62, 7, 14, "#e6d9c4", "#756d80") + rectSvg(53, -64, 9, 3, roof),
          pathSvg("M-5 -33L37 -60L79 -33z", roof) + pathSvg("M-5 -33L37 -60L40 -58L0 -33zM72 -25h32l-6 -10h-24z", edge),
          dotSvg(37, -42, 4.5, frame) + dotSvg(37, -42, 3.2, pane),
          [7, 50].map((wx) => rectSvg(wx - 1.5, -27.5, 17, 15, frame, 1) + rectSvg(wx, -26, 14, 12, pane) + pathSvg(`M${wx + 7} -26v12M${wx} -20h14`, "none", frame, 1.2) + rectSvg(wx, -13.5, 14, 2.5, "#5f8f4e", 1)).join(""),
          rectSvg(30, -21, 14, 21, frame, 1) + rectSvg(31.5, -19.5, 11, 19.5, "#3f7f93") + dotSvg(40, -9, 0.9, "#f6e3b0"),
          rectSvg(78, -19, 18, 19, frame) + [0, 1, 2, 3].map((i) => box(k, 79.5, -17.5 + i * 4.4, 15, 3.6, "#dfe5e8", "#a49cac")).join(""),
        ].join("")}</g>`,
        x.person ? pathSvg("M-3 -3Q-8 -1 -26 0H2Q8 -1 10 -3z", k("#ead9b8", "#6c6670")) + walker(-22, 0, 0.6) : "",
      ].join("");
    },
  },
  living: {
    wall: ["#dbe7e4", "#26343a", "stripes"],
    x: 38,
    draw: (k, x) =>
      [
        sceneWindow(k, -84, -74, x.open),
        x.open ? "" : pathSvg("M-92 -78h14q-1 30 -8 50h-6zM-32 -78h-14q1 30 8 50h6z", k("#e3a06f", "#9a6747")) + rectSvg(-96, -79, 68, 3, "#8d6041", 1.5),
        x.open ? "" : rectSvg(4, -70, 17, 20, "#ffffff", 1) + rectSvg(6, -68, 13, 16, "#d9734e") + dotSvg(12.5, -60, 4, "#ffe2a0"),
        rectSvg(27, -66, 21, 15, "#ffffff", 1) + rectSvg(29, -64, 17, 11, "#7fa6c9") + pathSvg("M29 -53l6 -6l5 4l3 -2l3 4z", "#4d7e89"),
        rectSvg(-14, -40, 70, 24, "#5d8f9a", 7) + rectSvg(-20, -28, 13, 26, "#4d7e89", 5) + rectSvg(49, -28, 13, 26, "#4d7e89", 5),
        rectSvg(-8, -24, 58, 14, "#74a7b2", 4) + rectSvg(20, -24, 1.2, 14, "#5d8f9a") + rectSvg(-8, -11, 58, 7, "#4d7e89", 2) + rectSvg(-3, -37, 15, 13, "#efb96d", 3),
        rectSvg(-12, -4, 3, 4, "#5b4536") + rectSvg(51, -4, 3, 4, "#5b4536"),
        floorLamp(k, 78, x.lit),
      ].join(""),
  },
  bedroom: {
    wall: ["#d9dff0", "#2c3150", "stripes"],
    x: -10,
    draw: (k, x) =>
      [
        sceneWindow(k, -52, -74, x.open),
        x.open ? "" : pathSvg("M-60 -78h13q-1 30 -8 50h-5zM0 -78h-13q1 30 8 50h5z", k("#d98a9b", "#8f5a68")) + rectSvg(-64, -79, 68, 3, "#8d6041", 1.5),
        x.lit ? halo(18, -36, 20, k) : "",
        pathSvg("M10 -33h16l-4 -11h-8z", x.lit ? "#ffd468" : k("#d8cdb8", "#8d8677")) + rectSvg(17, -33, 2, 10, "#3a3350") + rectSvg(9, -23, 18, 23, "#a87850", 2) + rectSvg(12, -19, 12, 7, "#8d6041", 1),
        rectSvg(-46, -14, 52, 14, "#7fa6c9", 4) + rectSvg(-46, -21, 50, 11, k("#ffffff", "#cfd6e6"), 4) + rectSvg(-50, -36, 6, 36, "#8d6041", 2) + rectSvg(-43, -27, 18, 9, k("#f3ece2", "#dcd6cc"), 4),
        rectSvg(-44, -2, 4, 2, "#5b4536") + rectSvg(1, -2, 4, 2, "#5b4536"),
      ].join(""),
  },
  kitchen: {
    wall: ["#e2ecf1", "#2b3640", "tiles"],
    x: 0,
    draw: (k, x) =>
      [
        rectSvg(-70, -76, 44, 20, k("#8fb0b6", "#5d7f86"), 2) + rectSvg(-49, -74, 1.4, 16, "#4d7e89") + rectSvg(38, -76, 34, 20, k("#8fb0b6", "#5d7f86"), 2),
        rectSvg(-74, -36, 150, 5, "#c9a77d", 1) + rectSvg(-70, -31, 142, 31, "#5d7f86") + rectSvg(-66, -28, 40, 25, "#6c9097", 2) + rectSvg(30, -28, 38, 25, "#6c9097", 2),
        rectSvg(-22, -28, 48, 25, x.puddle ? "#232a33" : "#6c9097", 2) + dotSvg(-30, -15, 1.5, "#e5d7b0") + dotSvg(34, -15, 1.5, "#e5d7b0"),
        rectSvg(-20, -39, 44, 4, "#aeb9c2", 2) + pathSvg("M2 -38v-16q0 -8 8 -8t8 8v3", "none", k("#9fabb5", "#c6d0d8"), 4) + rectSvg(-6, -42, 5, 5, k("#9fabb5", "#c6d0d8"), 1),
        rectSvg(-60, -50, 13, 14, "#d9734e", 2) + rectSvg(-44, -46, 9, 10, "#e5c07a", 2) + dotSvg(54, -43, 7, "#6fa35c") + rectSvg(49, -41, 10, 6, "#b3623f", 1),
        x.puddle ? pathSvg("M2 -28v8q0 6 7 6h6v12", "none", "#aeb9c2", 4) + [[9, -12], [4, -8], [12, -7]].map(([a, b]) => pathSvg(`M${a} ${b}q-3.5 5 0 7q3.5 -2 0 -7z`, "#63b9f2")).join("") : "",
      ].join(""),
  },
  bathroom: {
    wall: ["#d9eef1", "#1f3338", "tiles"],
    x: -12,
    draw: (k) =>
      [
        rectSvg(-52, -72, 34, 34, k("#ffffff", "#8fa9b0"), 17) + rectSvg(-49, -69, 28, 28, k("#bfe0ea", "#4a6a74"), 14) + pathSvg("M-43 -51l12 -12M-37 -49l8 -8", "none", "#ffffff", 1.5, 'opacity=".7"'),
        rectSvg(-58, -30, 46, 30, "#a87850", 2) + rectSvg(-54, -24, 38, 9, "#8d6041", 1) + rectSvg(-54, -12, 38, 9, "#8d6041", 1) + rectSvg(-61, -34, 52, 5, "#ffffff", 2) + pathSvg("M-35 -34v-7h6", "none", "#9fabb5", 3),
        pathSvg("M8 -28h78q0 24 -14 24h-50q-14 0 -14 -24z", "#ffffff") + rectSvg(4, -31, 86, 4.5, k("#e9eef1", "#c9d3d8"), 2) + rectSvg(20, -4, 5, 4, "#9fabb5") + rectSvg(69, -4, 5, 4, "#9fabb5"),
        pathSvg("M80 -31v-32q0 -6 -7 -6h-5", "none", "#9fabb5", 2.5) + pathSvg("M62 -66h12l2 4h-16z", "#9fabb5") + rectSvg(30, -31, 15, 15, "#e9a15f", 1),
      ].join(""),
  },
  office: {
    wall: ["#e6ecfa", "#232a40", "stripes"],
    x: 8,
    draw: (k, x) =>
      [
        sceneWindow(k, -80, -74, x.open),
        rectSvg(-22, -32, 96, 4, "#a87850", 1) + rectSvg(-18, -28, 3, 28, "#8d6041") + rectSvg(67, -28, 3, 28, "#8d6041") + rectSvg(44, -28, 23, 20, "#b98a63", 1) + rectSvg(50, -20, 11, 2, "#6f4b31", 1),
        rectSvg(4, -60, 38, 24, "#2d333b", 2) + rectSvg(6, -58, 34, 20, "#4f8fc0", 1) + pathSvg("M10 -43l7 -7l6 4l9 -8", "none", "#ffffff", 1.5) + rectSvg(21, -36, 4, 3, "#2d333b") + rectSvg(15, -33.5, 16, 1.5, "#2d333b", 0.7),
        x.lit ? halo(54, -50, 17, k) : "",
        pathSvg("M58 -32v-12l-7 -8", "none", "#4b4337", 2) + pathSvg("M44 -50l10 -6l3 7z", x.lit ? "#ffd468" : "#d9734e"),
        rectSvg(6, -26, 24, 17, "#5d8f9a", 5) + rectSvg(16, -9, 4, 6, "#2d333b") + pathSvg("M8 -1h20", "none", "#2d333b", 3),
      ].join(""),
  },
  garage: {
    wall: ["#e4e6e6", "#2a2e34", "stripes"],
    x: 6,
    draw: (k) =>
      [
        rectSvg(-84, -70, 42, 3, "#a87850") + rectSvg(-84, -50, 42, 3, "#a87850") + rectSvg(-80, -81, 12, 11, "#d9734e", 1) + rectSvg(-64, -79, 9, 9, "#efb96d", 1) + rectSvg(-78, -61, 20, 11, "#7fa6c9", 1) + rectSvg(-54, -60, 9, 10, "#6fa35c", 1),
        pathSvg("M-20 -24q3 -20 14 -20h38q8 0 20 20l14 3q6 2 6 9v4h-96v-8q0 -6 4 -8z", "#3f7fb5") + pathSvg("M-13 -25q3 -14 9 -14h15v14zM15 -39h16q5 0 13 14h-29z", k("#cfe6f5", "#8fb0cf")),
        dotSvg(-2, -8, 8, "#2d333b") + dotSvg(-2, -8, 3.5, "#aeb9c2") + dotSvg(48, -8, 8, "#2d333b") + dotSvg(48, -8, 3.5, "#aeb9c2") + rectSvg(68, -20, 4, 4, "#ffe08f", 1),
      ].join(""),
  },
};

const puddle = () => `<ellipse cx="6" cy="-1" rx="46" ry="4" fill="#4aa7e6"/><ellipse cx="-4" cy="-2" rx="24" ry="1.6" fill="#9ad4f8" opacity=".7"/>`;
const smoke = (k) => [[-60, 14], [-36, 18], [-8, 15], [20, 19], [48, 15], [74, 17]].map(([x, r]) => dotSvg(x, -78, r, k("#8b939c", "#a9b1ba"), 'opacity=".55"')).join("");

// The place of an episode and what happens there: { place, person, robot, open, lit, puddle, smoke }.
export const sceneOf = (e) => {
  if (!e) return { place: "outside" };
  if (e.kind === "return" || e.kind === "departure") return { place: e.kind === "return" ? "door" : "outside", person: true };
  if (e.kind === "wake") return { place: "bedroom", lit: true };
  const now = new Map(e.items.map((i) => [i.id, i]).reverse());
  const on = (test) => [...now.values()].some((i) => test(i) && i.tone !== "idle");
  const opened = on((i) => i.deviceClass === "window");
  const lit = on((i) => i.domain === "light");
  if (e.kind === "cleaning") return { place: e.roomType || "living", robot: true };
  if (e.kind === "alert") {
    const wet = e.main.deviceClass === "moisture";
    return { place: e.roomType || (wet ? "kitchen" : "outside"), ...(wet ? { puddle: true } : {}), ...(["smoke", "gas", "carbon_monoxide"].includes(e.main.deviceClass) ? { smoke: true } : {}) };
  }
  const guess = e.main.deviceClass === "window" ? "bedroom" : ["light", "media_player", "vacuum"].includes(e.main.domain) ? "living" : e.main.cat === "openings" || e.main.cat === "alerts" ? "door" : "outside";
  return { place: e.roomType || guess, ...(opened ? { open: true } : {}), ...(lit ? { lit: true } : {}) };
};

export const placeWall = (spec) => PLACES[spec.place].wall;
export const placeSvg = (k, spec) => PLACES[spec.place].draw(k, spec) + (spec.puddle ? puddle() : "") + (spec.smoke ? smoke(k) : "") + (spec.robot ? robot() : "");

// The picture of an episode's tile, by day or night.
export const vignette = (spec, night) => {
  const key = JSON.stringify([spec, night]);
  return once("v", `vignette ${key}`, () => {
    countIds(`v${key.replace(/\W/g, "")}`);
    const [day, dark, cover] = placeWall(spec);
    const k = scenePalette([day, dark, "#c08a5b", "#59402c"], night);
    const { x } = PLACES[spec.place];
    return `<svg viewBox="${x - 52} -80 104 84" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${wallFace(k, cover, x - 104, -80, 208, 80)}${placeSvg(k, spec)}${rectSvg(x - 104, 0, 208, 4, k.floor)}</svg>`;
  });
};
