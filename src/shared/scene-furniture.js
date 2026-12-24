// ---------------------------------------------------------------------------
// The furniture of the room, kept quiet behind the subject
// ---------------------------------------------------------------------------
import { fadedIn, muted, nextId } from "./scene-kit.js";

// The furniture of each place, 230 × 80 (x 200 to 430): `{day|night}` where the two differ. Drawn in full colour here,
// muted towards the wall by decorSvg().
export const DECOR_PARTS = {
  hallway: `<rect x="228" y="14" width="20" height="24" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <path d="M230 36l6 -9l4 4l3 -3l4 8Z" fill="#e2574c"/>
    <circle cx="242" cy="21" r="2.2" fill="#ffd166"/>
    <rect x="254" y="10" width="20" height="24" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <path d="M256 32l6 -9l4 4l3 -3l4 8Z" fill="#4f86c6"/>
    <circle cx="268" cy="17" r="2.2" fill="#ffd166"/>
    <rect x="280" y="16" width="20" height="24" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <path d="M282 38l6 -9l4 4l3 -3l4 8Z" fill="#6bb04f"/>
    <circle cx="294" cy="23" r="2.2" fill="#ffd166"/>
    <rect x="236" y="56" width="66" height="4" fill="{#c99a68|#7a5a40}" rx="1"/>
    <path d="M242 60v20M296 60v20" stroke="{#a57a4e|#5b4130}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M262 56q-5 -8 0 -13h6q5 5 0 13Z" fill="#4fb3a4"/>
    <path d="M265 43q-4 -8 -8 -9M265 43v-12M265 43q4 -8 8 -9" stroke="#4aa564" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="278" y="51" width="14" height="5" fill="#8f6bd0" rx="1"/>
    <ellipse cx="270" cy="79.5" rx="44" ry="1.5" fill="#e8705a"/>`,
};

// The furniture of a place, muted, fading in after the text (`fade`), with a clearing behind the subject (`clear`:
// x, y and the two radii).
export const decorSvg = (k, name, dx = 0, m = undefined, clear = [344, 36, 82, 38], fade = true) => {
  const parts = DECOR_PARTS[name].replace(/\{([^{}|]*)\|([^{}|]*)\}/g, k("$1", "$2"));
  let g = `<g transform="translate(${dx} 0)">${muted(k, parts, m ?? undefined)}</g>`;
  if (fade) g = fadedIn(g);
  if (!clear) return g;
  const id = nextId();
  const [x, y, rx, ry] = clear;
  return `${g}<radialGradient id="${id}"><stop offset="0" stop-color="${k.wall}" stop-opacity=".95"/><stop offset=".62" stop-color="${k.wall}" stop-opacity=".8"/><stop offset="1" stop-color="${k.wall}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
};
