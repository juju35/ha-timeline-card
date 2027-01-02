// ---------------------------------------------------------------------------
// What the header is drawn with: shapes, lights, the wall and the floor.
// A scene is 256 × 90 (x 200 to 456), standing on the floor at y 80.
// ---------------------------------------------------------------------------
// Ids of the gradients and masks: counted again for each scene, so that the same scene always gives the same markup
// (a card lives in its own shadow root, where its ids cannot clash with another's). `prefix` tells its drawings apart.
let idPrefix = "";
let idCount = 0;
export const countIds = (prefix) => {
  idPrefix = prefix;
  idCount = 0;
};
export const nextId = () => `sc-${idPrefix}${++idCount}`;

// The day or night colours of a scene: called with the two values, it gives the one to use. `t`, `t2` and `hi` are quiet
// tones of the wall, for what must stay behind the subject.
export const scenePalette = ([day, dark, ground, darkGround], night) => {
  const k = (d, n) => (night ? n : d);
  k.n = night;
  k.wall = night ? dark : day;
  k.floor = night ? darkGround : ground;
  k.t = night ? mixHex(k.wall, "#ffffff", 0.075) : mixHex(k.wall, "#40526a", 0.115);
  k.t2 = night ? mixHex(k.wall, "#ffffff", 0.13) : mixHex(k.wall, "#40526a", 0.2);
  k.hi = night ? mixHex(k.wall, "#ffffff", 0.04) : mixHex(k.wall, "#ffffff", 0.55);
  return k;
};
export const mixHex = (a, b, t) => {
  const at = (c, i) => Number.parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
};

// Shapes, as markup.
export const rectSvg = (x, y, w, h, f, rx = 0, e = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${rx ? ` rx="${rx}"` : ""} ${e}/>`;
export const dotSvg = (x, y, r, f, e = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
export const pathSvg = (d, f = "none", s = null, w = 2, e = "") =>
  `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ""} ${e}/>`;

// A halo around (x, y), in the colour of a light.
export const glowSvg = (x, y, r, c, o = 0.6, ry = null) => {
  const i = nextId();
  return `<radialGradient id="${i}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".45" stop-color="${c}" stop-opacity="${o * 0.45}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry || r}" fill="url(#${i})"/>`;
};
export const band = (y, h, c) =>
  rectSvg(-1200, y, 1656, h, c);
export const tiled = (w, h, inner, x, y, ww, hh, e = "") => {
  const i = nextId();
  return `<pattern id="${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${inner}</pattern><rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="url(#${i})" ${e}/>`;
};

// A wall `w` wide and `h` high: wallpaper and a skirting board inside, bricks or tiles, or the open sky.
export const wallFace = (k, cover, x, y, w, h) => {
  const face = rectSvg(x, y, w, h, k.wall);
  const joint = mixHex(k.wall, k("#7a6a55", "#ffffff"), k(0.16, 0.07));
  if (cover === "sky") return face;
  if (cover === "bricks") return face + tiled(24, 19, pathSvg("M0 9H24M0 18.5H24M5 9.5V18.5M17 0V9", "none", joint, 1), x, y, w, h);
  if (cover === "tiles") return face + tiled(16, 16, pathSvg("M0 15.5H16M15.5 0V16", "none", mixHex(k.wall, k("#4f7f92", "#ffffff"), k(0.2, 0.07)), 1), x, y, w, h);
  const skirting = k("#ffffff", "#59616f");
  return face + tiled(16, 80, rectSvg(4, 0, 8, 80, "#ffffff"), x, y, w, h - 6, `opacity="${k(0.3, 0.028)}"`) + rectSvg(x, y + h - 6, w, 6, skirting) + rectSvg(x, y + h - 6, w, 1, mixHex(skirting, "#5b6778", 0.22));
};

// The 10 px of floor under it.
export const floorSvg = (k) => {
  const c = k.floor;
  const joint = mixHex(c, "#000000", 0.2);
  const planks = pathSvg("M8 81v4.4M31 85.4v4.6", "none", joint, 0.9) + pathSvg("M18 83.2h11M38 87.6h8M0 87.6h1", "none", mixHex(c, "#000000", 0.09), 0.7);
  return band(80, 10, c) + band(80, 1.3, mixHex(c, "#ffffff", k(0.25, 0.12))) + band(81.3, 0.8, joint) + tiled(46, 90, planks, -1200, 80, 1656, 10) +
    band(85.2, 0.7, mixHex(c, "#000000", 0.13));
};
