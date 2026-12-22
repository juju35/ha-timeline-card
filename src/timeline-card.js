/**
 * timeline-card / timeline-mini-card: what happened at home today. Home Assistant's logbook over the day (or the last
 * hours), grouped by part of the day, with filter pills by kind (people, openings, devices, alerts), repeats folded and
 * each entry in the colour of its state.
 * https://github.com/juju35/ha-timeline-card
 */

// How often the logbook is read again (ms), and how often "8 minutes ago" and the clock are redrawn.
const TL_REFRESH = 60 * 1000;
// An entry this recent (ms) lights the lamp of the hall.
const TL_RECENT = 15 * 60 * 1000;

// ── Banner ───────────────────────────────────────────────────────────────────
// The illustrated header's scene: the entrance hall, 230 × 80 (x 200 to 430), drawn from the banner's right edge and fading
// in after the text. A wall clock shows the time; on the wall, the day's entries as a string of dots, the last one a green
// tick, or red for an active alert, with an alarm light flashing by the door; the lamp on the console is lit for a recent
// entry (and by night); the front door is open on the garden while an opening is open. By night (the dark theme), the hall
// is dark and the moon is out. No ids, so that two cards on a page never share one.
const tlScene = ({ night, hour, minute, lit, open, alert }) => {
  const k = (day, dark) => (night ? dark : day);
  const hand = (angle, length, width) => `<path d="M252 32v-${length}" stroke="#24384f" stroke-width="${width}" stroke-linecap="round" transform="rotate(${angle.toFixed(1)} 252 32)"/>`;
  const ticks = Array.from({ length: 12 }, (_, i) => `<path d="M252 16v3" stroke="#8b98b8" stroke-width="1.4" transform="rotate(${i * 30} 252 32)"/>`).join("");
  const clock = `<circle cx="252" cy="32" r="21" fill="${k("#fff", "#dfe6f5")}" stroke="#3f63c8" stroke-width="4"/>${ticks}${hand(((hour % 12) + minute / 60) * 30, 9, 2.6)}${hand(minute * 6, 13.5, 2)}<circle cx="252" cy="32" r="2" fill="#e03131"/>`;
  const last = alert ? `<circle cx="351" cy="24" r="6.5" fill="#ff3b30" stroke="#fff" stroke-width="1.6"/>` : `<circle cx="351" cy="24" r="6.5" fill="#2fae54" stroke="#fff" stroke-width="1.6"/>`;
  const signs = `<path d="M285.5 24h5M288 21.5v5M306.5 24l2 2l3.5 -4M328 26.5l4 -5${alert ? "M351 21v3.5M351 27v.1" : "M348.5 24l2 2l3.5 -4"}" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const lamp = `${lit ? `<circle cx="298" cy="38" r="22" fill="#ffc933" opacity=".22"/>` : ""}<path d="M291 42L294 33H302L305 42Z" fill="${lit ? "#ffd257" : k("#dfe5ea", "#8b98a8")}"/>`;
  const door = open
    ? `<rect x="364" y="8" width="42" height="72" fill="${k("#fff", "#8b95a6")}" rx="1"/><rect x="368" y="12" width="34" height="68" fill="${k("#bae0f8", "#1f3255")}"/>${night ? `<circle cx="388" cy="24" r="10.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="388" cy="24" r="3.5" fill="#f1ecd2"/><g fill="#d6cfae" opacity=".8"><circle cx="386" cy="22.5" r="0.84"/><circle cx="390.2" cy="25.4" r="1.05"/><circle cx="387.4" cy="27.4" r="0.53"/></g>` : `<circle cx="388" cy="24" r="12" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="388" cy="24" r="4" fill="#ffb400"/>`}<path d="M368 66q17 -8 34 -2V80H368Z" fill="${k("#8ccb6d", "#23503f")}"/><path d="M382 80l4 -14h4l8 14Z" fill="${k("#e5d8bf", "#8b8272")}"/><path d="M402 12L418 6V88L402 80Z" fill="${k("#3f7fd0", "#2a5fa3")}"/><path d="M406 17l8 -3v24l-8 1ZM406 46l8 1v26l-8 -3Z" stroke="#fff" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4"/><circle cx="415" cy="46" r="1.6" fill="#ffd166"/><rect x="372" y="79" width="28" height="2.5" fill="#8a6038" rx="1"/>`
    : `<rect x="362" y="6" width="46" height="74" fill="${k("#fff", "#a5b0bd")}" rx="1"/><rect x="367" y="11" width="36" height="69" fill="${k("#356fba", "#25528e")}"/><rect x="376" y="17" width="18" height="14" fill="${k("#bfe2f7", "#ffd86b")}" rx="0.6" stroke="${k("#fff", "#a5b0bd")}" stroke-width="1.6"/><path d="M385 17V31M376 24H394" stroke="${k("#fff", "#a5b0bd")}" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="372" y="38" width="11" height="34" fill="#000" rx="1" opacity=".14"/><rect x="387" y="38" width="11" height="34" fill="#000" rx="1" opacity=".14"/><circle cx="398" cy="48" r="1.9" fill="#ffd257"/>`;
  const light = alert ? `<circle class="beacon" cx="357" cy="48" r="13" fill="#ff3b30" opacity=".24"/><rect x="351.5" y="45" width="10" height="7" fill="#fff" rx="1.5" stroke="#c3ccd6"/><path d="M353 45a3.5 3.5 0 0 1 7 0Z" fill="#ff3b30"/>` : "";
  return `${clock}<path d="M286 24H352" stroke="${k("#a9b6dc", "#7b88a8")}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="288" cy="24" r="6.5" fill="#8f7be0" stroke="#fff" stroke-width="1.6"/><circle cx="309" cy="24" r="6.5" fill="#17b09a" stroke="#fff" stroke-width="1.6"/><circle cx="330" cy="24" r="6.5" fill="#ff9d2e" stroke="#fff" stroke-width="1.6"/>${last}${signs}<rect x="284" y="52" width="62" height="3.5" fill="${k("#c99a68", "#7a5a40")}" rx="1"/><rect x="288" y="55.5" width="54" height="12" fill="${k("#b98250", "#6b4d35")}" rx="1"/><path d="M315 56v11" stroke="#7a5030" stroke-width="0.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M291 67.5V80M339 67.5V80" stroke="${k("#a57a4e", "#5b4130")}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${lamp}<path d="M298 42V51M294 51.5h8" stroke="#7b8794" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="322" y="44" width="14" height="8" fill="#e8705a" rx="1"/><path d="M325 46.5h8M325 49h5" stroke="#fff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${door}${light}`;
};

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".room")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};

// The status pill's place, decided by measurement after each render and each new width (the same rule on every
// card): on the title row, right after the title, only when the whole title and the pill's whole label fit there;
// otherwise on its own line under the subtitle (clamped to one line). When the label is still cut there, or the text
// block leaves the banner or runs over its ground strip, the pill keeps its dot alone, on the title row (its label
// stays in title and aria-label). A card of 200 px or less shows the dot alone anyway (CSS), beside the title.
// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
const tlTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
const tlPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .bpill");
  const text = pill?.querySelector(".bpt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".title");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name ? tlTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (tlTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// ── Card ─────────────────────────────────────────────────────────────────────
class TimelineCard extends RcCard {
  static tag = "timeline-card";
  static i18n = TL_I18N;
  static defaults = { illustration: true, illustration_theme: "auto", show_subtitle: true, show_filters: true, fold: true, max_events: 12 };

  static getStubConfig() {
    return {};
  }

  getCardSize() {
    return 6;
  }

  connectedCallback() {
    super.connectedCallback?.();
    this._timer ??= setInterval(() => {
      this._sig = null;
      this._render();
    }, TL_REFRESH);
    // The logbook is read once the card is on screen (a card further down the dashboard asks for nothing until then).
    if (typeof IntersectionObserver === "function" && !this._seen) {
      this._io ??= new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        this._seen = true;
        this._io.disconnect();
        this._io = null;
        this._render();
      });
      this._io.observe(this);
    }
    // A new width: the status pill is fitted again (in the next frame, and only for a new width).
    if (typeof ResizeObserver !== "function") return;
    this._resize ??= new ResizeObserver((entries) => {
      // The exact width: a CSS breakpoint crossed by a fraction of a pixel changes the header too.
      const w = entries.at(-1).contentRect.width;
      if (w === this._fitWidth) return;
      this._fitWidth = w;
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => this._fitPill());
    });
    this._resize.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback?.();
    clearInterval(this._timer);
    this._timer = undefined;
    this._io?.disconnect();
    this._io = null;
    this._resize?.disconnect();
    this._fitWidth = undefined;
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
    // Left (another view): back to the first events and every category.
    this._all = false;
    this._filter = "all";
  }

  _visible() {
    return this._seen || typeof IntersectionObserver !== "function";
  }

  // The start of the window: local midnight, or `hours_to_show` hours ago.
  _start(now) {
    const h = Number(this._config.hours_to_show);
    if (h > 0) return now - Math.min(h, 168) * 3600000;
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  // The logbook over the window, through the WebSocket (`logbook/get_events`), else the REST API.
  async _fetch(key, start) {
    const h = this._hass;
    if (this._busy) return;
    this._busy = true;
    const ids = this._config.entities || [];
    const from = new Date(start).toISOString();
    const to = new Date(Date.now()).toISOString();
    let list = null;
    try {
      if (h.callWS) list = await h.callWS({ type: "logbook/get_events", start_time: from, end_time: to, ...(ids.length ? { entity_ids: ids } : {}) });
      else list = await h.callApi("GET", `logbook/${encodeURIComponent(from)}?end_time=${encodeURIComponent(to)}${ids.length ? `&entity=${ids.join(",")}` : ""}`);
    } catch {
      list = null;
    } finally {
      this._busy = false;
    }
    this._log = { key, at: Date.now(), list: Array.isArray(list) ? list : null };
    this._sig = null;
    this._render();
  }

  // Every entry of the window, newest first, with its category, tone, icon, text and part of the day.
  _collect() {
    const h = this._hass;
    const c = this._config;
    const now = Date.now();
    const start = this._start(now);
    const key = JSON.stringify([c.entities || [], c.hours_to_show || 0, start]);
    const log = this._log;
    const stale = !log || log.key !== key || now - log.at >= TL_REFRESH;
    if (this._visible() && stale && (h.callWS || h.callApi)) this._fetch(key, start);
    const base = { name: c.title || (Number(c.hours_to_show) > 0 ? this._t("title_hours", { n: Number(c.hours_to_show) }) : this._t("title")), now, items: [], counts: {}, alerts: 0 };
    if (!log || log.key !== key) return { ...base, state: "loading" };
    if (!log.list) return { ...base, state: "error" };
    const only = c.entities?.length ? new Set(c.entities) : null;
    const items = [];
    for (const raw of log.list) {
      const e = tlEntry(raw);
      if (!e || e.t < start) continue;
      if (only && !only.has(e.id)) continue;
      if ((c.exclude || []).some((p) => tlMatch(e.id, p))) continue;
      const so = h.states?.[e.id];
      const cat = tlCategory(e.id, so);
      const formatted = e.message || (so && h.formatEntityState ? h.formatEntityState(so, e.state) : e.state);
      items.push({
        id: e.id,
        t: e.t,
        cat,
        tone: tlTone(cat, e.state),
        icon: tlIcon(e.id, so, e.state),
        title: e.name || so?.attributes?.friendly_name || e.id,
        line: formatted,
        part: tlPart(e.t),
      });
    }
    items.sort((a, b) => b.t - a.t);
    const counts = Object.fromEntries(TL_CATS.map((k) => [k, items.filter((i) => i.cat === k).length]));
    // The alerts still active: an alert entity whose current state is an alert.
    const alerts = new Set(items.filter((i) => i.cat === "alerts" && tlTone("alerts", h.states?.[i.id]?.state) === "alert").map((i) => i.id)).size;
    const open = items.some((i) => i.cat === "openings" && tlTone("openings", h.states?.[i.id]?.state) === "open");
    return { ...base, state: items.length ? "ok" : "empty", items, counts, alerts, open };
  }

  _night() {
    const theme = this._config.illustration_theme;
    if (theme === "night" || theme === "day") return theme === "night";
    return this._dark();
  }

  _dark() {
    return !!this._hass.themes?.darkMode;
  }

  _time(t) {
    try {
      return new Intl.DateTimeFormat(this._lang(), { hour: "numeric", minute: "2-digit" }).format(new Date(t));
    } catch {
      return new Date(t).toTimeString().slice(0, 5);
    }
  }

  _date(t) {
    try {
      return new Intl.DateTimeFormat(this._lang(), { weekday: "long", day: "numeric", month: "long" }).format(new Date(t));
    } catch {
      return new Date(t).toDateString();
    }
  }

  // "8 minutes ago", "now".
  _ago(t, now) {
    const min = Math.round((now - t) / 60000);
    try {
      const f = new Intl.RelativeTimeFormat(this._lang(), { numeric: "auto" });
      return min < 60 ? f.format(-Math.max(0, min), "minute") : f.format(-Math.round(min / 60), "hour");
    } catch {
      return `${min} min`;
    }
  }

  // The status pill: the active alerts in red, else how many entries.
  _status(m) {
    if (m.alerts) return { text: this._tn("alerts", m.alerts), level: "alert" };
    if (m.state === "loading") return { text: this._t("loading"), level: "idle" };
    if (m.state === "error") return { text: this._t("error"), level: "idle" };
    return { text: this._tn("events", m.items.length), level: m.items.length ? "open" : "idle" };
  }

  // The illustrated header: the badge, the title, `sub` and the pill on the left, the entrance hall at the right, a 10 px
  // parquet strip edge to edge.
  _banner(m, sub, status) {
    const c = this._config;
    const nav = c.navigation_path;
    const night = this._night();
    const d = new Date(m.now);
    const scene = tlScene({ night, hour: d.getHours(), minute: d.getMinutes(), lit: night || (m.items[0] && m.now - m.items[0].t < TL_RECENT), open: m.open, alert: m.alerts > 0 });
    const chip = `<span class="bpill" title="${rcEsc(status.text)}" aria-label="${rcEsc(status.text)}"><span class="bdot"></span><span class="bpt">${rcEsc(status.text)}</span></span>`;
    return `
      <div class="banner${night ? " night" : ""}">
        <div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
          <div class="badge"><ha-icon icon="mdi:timeline-clock-outline"></ha-icon></div>
          <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div>${chip}</div>${sub}</div>
        </div>
        <svg class="room" viewBox="200 0 230 80" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${scene}</svg>
        <div class="ground"></div>
      </div>`;
  }

  // The classic header (`illustration: false`): badge, title with the pill, subtitle.
  _plainHead(m, sub, status) {
    const nav = this._config.navigation_path;
    return `<div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
      <div class="badge"><ha-icon icon="mdi:timeline-clock-outline"></ha-icon></div>
      <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div><span class="bpill" title="${rcEsc(status.text)}" aria-label="${rcEsc(status.text)}"><span class="bdot"></span><span class="bpt">${rcEsc(status.text)}</span></span></div>${sub}</div>
    </div>`;
  }

  // The status pill's place, on the banner and on the classic header (see tlPlacePill).
  _fitPill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      tlPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
    fitScene(this.shadowRoot, ".head :is(.title, .subt, .bpill, .evt)", 0.55);
  }

  // The filter pills: every category with entries, after "All"; a lone category needs no filter.
  _filters(m) {
    const cats = TL_CATS.filter((k) => m.counts[k]);
    if (this._config.show_filters === false || cats.length < 2) return "";
    const f = this._cat(m);
    const pill = (k, n) =>
      `<button class="fp${f === k ? " on" : ""}${k === "alerts" ? " fa" : ""}" data-f="${k}" aria-pressed="${f === k}">${rcEsc(this._t(`f_${k}`))}${n != null ? `<span class="fn">${n}</span>` : ""}</button>`;
    return `<div class="filters">${pill("all")}${cats.map((k) => pill(k, m.counts[k])).join("")}</div>`;
  }

  // The category filtered on: "all", or one that still has entries (with no filter pills, always "all").
  _cat(m) {
    const f = this._filter;
    return this._config.show_filters !== false && f && m.counts[f] ? f : "all";
  }

  _row(e, last) {
    return `<button class="ev t-${e.tone}"${e.id ? ` data-id="${rcEsc(e.id)}"` : ""}>
      <span class="et">${rcEsc(this._time(e.t))}</span>
      <span class="ed"><span class="ei"><ha-icon icon="${rcEsc(e.icon)}"></ha-icon></span>${last ? "" : '<span class="el"></span>'}</span>
      <span class="ex"><span class="en">${rcEsc(e.title)}${e.count > 1 ? `<span class="ec">×${e.count}</span>` : ""}</span><span class="es">${rcEsc(e.line)}</span></span>
    </button>`;
  }

  // The entries shown (filtered, folded, the first `max_events` unless "Show all"), grouped by part of the day.
  _list(m) {
    const f = this._cat(m);
    let rows = m.items.filter((i) => f === "all" || i.cat === f);
    if (this._config.fold !== false) rows = tlFold(rows);
    const max = Math.max(1, Math.round(Number(this._config.max_events) || 12));
    const cut = !this._all && rows.length > max;
    const shown = cut ? rows.slice(0, max) : rows;
    const groups = [];
    for (const r of shown) {
      if (groups.at(-1)?.part !== r.part) groups.push({ part: r.part, rows: [] });
      groups.at(-1).rows.push(r);
    }
    const body = groups
      .map((g) => `<div class="gh">${rcEsc(this._t(`g_${g.part}`))}</div><div class="gr">${g.rows.map((r, i) => this._row(r, i === g.rows.length - 1)).join("")}</div>`)
      .join("");
    const more = rows.length > max ? `<button class="more">${rcEsc(this._all ? this._t("show_less") : this._t("show_all", { n: rows.length }))}</button>` : "";
    return `<div class="list">${body}${more}</div>`;
  }

  _sub() {
    if (this._config.show_subtitle === false) return "";
    return `<div class="subt">${rcEsc(this._date(Date.now()))}</div>`;
  }

  _draw(m) {
    const c = this._config;
    const dark = this._dark();
    const night = this._night();
    const minute = Math.floor(m.now / 60000);
    if (!this._changed([m.state, m.items, m.alerts, m.open, dark, night, minute, this._filter, this._all])) return;
    const status = this._status(m);
    const head = c.illustration !== false ? this._banner(m, this._sub(), status) : this._plainHead(m, this._sub(), status);
    const body =
      m.state === "ok"
        ? `${this._filters(m)}${this._list(m)}`
        : `<div class="box none">${rcEsc(this._t(m.state === "loading" ? "loading" : m.state === "error" ? "error" : "nothing"))}</div>`;
    this._paint(status.level, head + body, "", `${dark ? " dk" : ""}`);
    this._fitPill();
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll(".ev[data-id]") || []) b.addEventListener("click", () => rcMoreInfo(this, b.dataset.id));
    for (const b of root.querySelectorAll(".fp") || [])
      b.addEventListener("click", () => {
        this._filter = b.dataset.f;
        this._all = false;
        this._render();
      });
    root.querySelector(".more")?.addEventListener("click", () => {
      this._all = !this._all;
      this._render();
    });
  }

  static styles = `
    ha-card { --c: var(--rc-info); }
    ha-card.lvl-alert { --c: var(--rc-alert); } ha-card.lvl-open { --c: var(--rc-info); } ha-card.lvl-idle { --c: var(--rc-idle); }
    .t-ok { --t: var(--rc-ok); } .t-warm { --t: var(--rc-warn); } .t-open { --t: var(--rc-info); } .t-alert { --t: var(--rc-alert); }
    .t-idle { --t: var(--rc-idle); } .t-media { --t: #7c4ddb; }
    .tt { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
    .tt .title { flex: none; }
    .subt { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .subt::first-letter { text-transform: uppercase; }
    :host([hide-title]) .head .tt { visibility: hidden; }
    .box { margin-top: 10px; border-radius: 12px; padding: 10px 12px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .none { font-size: 13px; color: var(--secondary-text-color); }
    .filters { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    /* No filled button (ha-* charter): an outline on a see-through face; the active one in the accent colour. */
    .fp { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 30px;
          padding: 0 12px; border-radius: 18px; font-size: 13px; font-weight: 500; color: var(--primary-text-color); background: transparent;
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
    .fp:hover { background: color-mix(in srgb, var(--rc-info) 8%, transparent); border-color: color-mix(in srgb, var(--rc-info) 40%, transparent); }
    .fp.on { color: color-mix(in srgb, var(--rc-info) 40%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--rc-info) 60%, transparent); }
    .fp.fa.on { color: color-mix(in srgb, var(--rc-alert) 40%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--rc-alert) 60%, transparent); }
    .fp.fa:hover { background: color-mix(in srgb, var(--rc-alert) 8%, transparent); border-color: color-mix(in srgb, var(--rc-alert) 40%, transparent); }
    .fp.on .fn { color: inherit; }
    .fp:focus-visible, .ev:focus-visible, .more:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .fn { font-size: 11px; color: var(--secondary-text-color); }
    .list { margin-top: 6px; }
    .gh { font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--secondary-text-color); margin: 12px 0 4px; }
    .ev { all: unset; box-sizing: border-box; width: 100%; display: flex; gap: 12px; cursor: default; border-radius: 10px; }
    .ev[data-id] { cursor: pointer; }
    .ev[data-id]:hover .ex { background: color-mix(in srgb, var(--t) 6%, transparent); }
    .et { flex: none; width: 4.9em; white-space: nowrap; text-align: right; padding-top: 9px; font-size: 12.5px; font-weight: 600; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
    .ed { flex: none; display: flex; flex-direction: column; align-items: center; }
    .ei { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--t);
          background: color-mix(in srgb, var(--t) 16%, transparent); }
    .ei ha-icon { --mdc-icon-size: 17px; }
    .el { flex: 1; width: 2px; min-height: 8px; background: var(--divider-color, rgba(127,127,127,.2)); }
    .ex { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 6px 8px 10px; margin-left: -6px; border-radius: 8px; }
    .en { font-size: 13.5px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ec { margin-left: 6px; font-size: 11px; font-weight: 600; padding: 0 6px; border-radius: 999px; color: var(--secondary-text-color);
          background: var(--secondary-background-color, rgba(127,127,127,.12)); }
    .es { font-size: 12px; font-weight: 500; color: color-mix(in srgb, var(--t) 60%, var(--primary-text-color, #212121)); overflow-wrap: anywhere; }
    .t-idle .es { color: var(--secondary-text-color); }
    ha-card.dk .es { color: color-mix(in srgb, var(--t) 60%, #fff); }
    ha-card.dk .t-idle .es { color: var(--secondary-text-color); }
    .more { all: unset; box-sizing: border-box; cursor: pointer; display: block; margin: 8px 0 2px auto; min-height: 32px; padding: 6px 14px;
            border-radius: 18px; font-size: 13px; font-weight: 500; color: var(--primary-text-color); background: transparent;
            border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
    .more:hover { background: color-mix(in srgb, var(--rc-info) 8%, transparent); border-color: color-mix(in srgb, var(--rc-info) 40%, transparent); }
    @container (max-width: 300px) { .et { width: 4.6em; font-size: 11px; } .ev { gap: 8px; } }
    /* Illustrated header (banner): 90 px, edge to edge, the title on the wall, the entrance hall at the right, a
       10 px parquet strip at the bottom. The badge's icon is in the status colour, by day and night. */
    .banner { position: relative; display: flex; height: 90px; margin: -12px -12px 0; overflow: hidden;
              background: linear-gradient(#fff, #fff) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.4) 0 8px, transparent 8px 16px), linear-gradient(#eff3fd, #d9e2f7);
              --bt: #0d2a45; --bs: #3b5b78; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(200px, 56%); }
    .banner.night { background: linear-gradient(#4a5472, #4a5472) 0 calc(100% - 10px) / 100% 6px no-repeat, repeating-linear-gradient(90deg, rgba(255,255,255,.025) 0 8px, transparent 8px 16px), linear-gradient(#2a3048, #363d59); --bt: #fff; --bs: rgba(255,255,255,.78); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.7); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    /* --sw is the width the text leaves the picture, which fades in after it; --sk its scale. */
    .banner .room { position: absolute; right: 0; bottom: 10px; width: calc(230px * var(--sk, 1)); height: calc(80px * var(--sk, 1)); overflow: hidden;
                    -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); }
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: linear-gradient(#b98a5c, #b98a5c) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #dcb077 0 40px, #c79a5f 40px 41px); }
    .banner.night .ground { background: linear-gradient(#6b5335, #6b5335) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, #5b4630 0 40px, #4a3825 40px 41px); }
    /* The mini card's expand / collapse button: 24 px, frosted, 5 px from the banner's top right corner. */
    .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; color: #33506b;
                    background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
    .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
    .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
    .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
    .banner .tt { min-width: 0; flex: 1 1 auto; }
    /* Status pill right after the title (see tlPlacePill). */
    .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .trow > .title { flex: 0 1 auto; min-width: 0; }
    .trow > .bpill { flex: none; max-width: none; }
    :host([hide-title]) .trow .title { visibility: hidden; }
    .head:has(.trow) { flex-wrap: nowrap; }
    .head:has(.trow)::after { content: none; }
    .bpill { display: inline-flex; align-items: center; gap: 4px; min-width: 0; box-sizing: border-box; overflow: hidden;
             white-space: nowrap; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px;
             background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
    .banner.night .bpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
    ha-card.dk > .head .bpill { color: color-mix(in srgb, var(--c) 45%, #fff); background: color-mix(in srgb, var(--c) 22%, transparent); }
    .bdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
    .bpt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    [data-wrap] .trow { display: contents; }
    [data-wrap] .trow > .bpill { order: 9; align-self: flex-start; max-width: 100%; margin-top: 3px; }
    .banner[data-wrap] .trow > .bpill { max-width: calc(100cqw - 80px); }
    [data-wrap] .subt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-dot] .bpill { padding: 0; background: none; }
    [data-dot] .bpt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @container (max-width: 200px) {
      .bpill { padding: 0; background: none; }
      .bpt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    }
    /* The mini card: the banner alone. */
    ha-card.bn { padding: 0; }
    ha-card.bn > .banner { margin: 0; --sw: min(150px, 40%); }
    ha-card.bn > .banner .room, .banner:has(.zoom) .room { right: 26px; --sf2: 14px; }
    /* Narrower cards: the hall is drawn smaller (75 %, then 55 % of its height). */
    @container (max-width: 420px) { .banner { --sw: 150px; } }
    @container (max-width: 340px) { .banner { --sw: 112px; --sk: .75; } ha-card.bn > .banner .room { display: none; } ha-card.bn > .banner .head { padding-right: 34px; } }
    @container (max-width: 260px) { .banner { --sw: 70px; --sk: .55; } }
    /* The mini card's second line: the last entry and how long ago, plain text cut with an ellipsis. */
    .banner .evt { all: unset; display: block; min-width: 0; color: var(--bs); font-size: 13px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .banner .evt[data-id] { cursor: pointer; }
    .banner .evt:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
    .lvl-alert .banner .beacon { animation: rc-pulse 1.6s ease-in-out infinite; }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const tlSchema = (booleans) => (lang) => [
  { name: "title", selector: { text: {} } },
  { name: "navigation_path", selector: { navigation: {} } },
  { name: "entities", selector: { entity: { multiple: true } } },
  { name: "exclude", selector: { entity: { multiple: true } } },
  { name: "hours_to_show", selector: { number: { min: 1, max: 168, step: 1, mode: "box" } } },
  { name: "max_events", selector: { number: { min: 1, max: 100, step: 1, mode: "box" } } },
  ...rcBooleans(...booleans),
  {
    name: "illustration_theme",
    selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(TL_I18N, lang, `ed_theme_${value}`) })) } },
  },
  ...rcAdvanced(TL_I18N, lang, "language"),
];

const TL_HELPERS = ["title", "entities", "exclude", "hours_to_show", "max_events", "fold", "zoom", "language"];

const TimelineCardEditor = rcEditor({
  card: TimelineCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_filters", "fold", "illustration"]),
});

rcRegister(TimelineCard, TimelineCardEditor, "Timeline Card", "What happened at home today: the logbook grouped by part of the day, with filter pills and repeats folded");

// ── Mini card ────────────────────────────────────────────────────────────────
// The banner alone: the title with how many entries (or the active alerts), then the last entry and how long ago; the
// zoom button opens the full card in place.
class TimelineMiniCard extends rcMini(
  TimelineCard,
  "timeline-mini-card",
  `
    /* illustration: false — the line under the title, written like a chip of the plain mini card. */
    .mini .evt { all: unset; display: block; min-width: 0; max-width: 100%; box-sizing: border-box; padding: 0 5px 0 4px; font-size: 12px; font-weight: 500;
                 line-height: 24px; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mini .evt[data-id] { cursor: pointer; }
    .mini .evt:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
  `,
) {
  getCardSize() {
    return this._zoomed ? super.getCardSize() : 1;
  }

  _drawMini(m) {
    const night = this._night();
    const dark = this._dark();
    const minute = Math.floor(m.now / 60000);
    if (!this._changed(["mini", m.state, m.items[0], m.items.length, m.alerts, m.open, night, dark, minute])) return;
    const e = m.items[0];
    const status = this._status(m);
    const text = e ? `${e.title} · ${e.line} · ${this._ago(e.t, m.now)}` : this._t(m.state === "ok" || m.state === "empty" ? "nothing" : m.state === "error" ? "error" : "loading");
    const line = `<button class="subt evt"${e?.id ? ` data-id="${rcEsc(e.id)}"` : ""} title="${rcEsc(text)}">${rcEsc(text)}</button>`;
    const c = this._config;
    // `illustration: false`: the plain mini card, like the full card's plain header.
    const banner = c.illustration !== false;
    if (banner)
      this.shadowRoot.innerHTML = `<style>${RC_BASE_STYLES}${this.constructor.styles}</style>
      <ha-card class="lvl-${status.level} bn${dark ? " dk" : ""}">${this._banner(m, line, status)}</ha-card>`;
    else
      this._paintMini({ level: status.level, icon: "mdi:timeline-clock-outline", status: status.text, chips: line, cls: dark ? " dk" : "", bindChips: false, title: m.name });
    const root = this.shadowRoot;
    if (banner && c.navigation_path) rcBindNav(root.querySelector(".head"), c.navigation_path);
    for (const el of root.querySelectorAll(".evt[data-id]")) el.addEventListener("click", () => rcMoreInfo(this, el.dataset.id));
    this._fitPill();
  }
}

const TimelineMiniCardEditor = rcEditor({
  card: TimelineMiniCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_filters", "fold", "illustration", "zoom"]),
});

rcRegister(TimelineMiniCard, TimelineMiniCardEditor, "Timeline Mini Card", "The last thing that happened at home and how many today, with a zoom to the full timeline");
