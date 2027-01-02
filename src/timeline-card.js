/**
 * timeline-card / timeline-mini-card: what happened at home today. Home Assistant's logbook over the day (or the last
 * hours), grouped by part of the day, with filter pills by kind (people, openings, devices, alerts), repeats folded and
 * each entry in the colour of its state.
 * https://github.com/juju35/ha-timeline-card
 */

// How often the logbook is read again (ms), and how often "8 minutes ago" is redrawn.
const TL_REFRESH = 60 * 1000;

// ── Banner ───────────────────────────────────────────────────────────────────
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
  static defaults = { illustration: true, animations: true, illustration_theme: "auto", show_subtitle: true, show_filters: true, show_replay: true, fold: true, max_events: 12 };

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
    // Left (another view): back to the first events, every category and live mode.
    this._replayStop();
    this._replayAt = null;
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
    // The last hours start a little later at every draw: only midnight's start belongs in the key, else it never matches.
    const key = JSON.stringify([c.entities || [], c.hours_to_show || 0, Number(c.hours_to_show) > 0 ? 0 : start]);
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
        rawState: e.state,
        part: tlPart(e.t),
      });
    }
    items.sort((a, b) => b.t - a.t);
    const replayTimes = [...new Set(items.filter((i) => i.id && i.rawState).map((i) => i.t))].sort((a, b) => a - b);
    const range = replayTimes.length > 1 ? { min: replayTimes[0], max: replayTimes.at(-1), times: replayTimes } : null;
    const counts = Object.fromEntries(TL_CATS.map((k) => [k, items.filter((i) => i.cat === k).length]));
    // The alerts still active: an alert entity whose current state is an alert.
    const active = items.filter((i) => i.cat === "alerts" && tlTone("alerts", h.states?.[i.id]?.state) === "alert");
    const alerts = new Set(active.map((i) => i.id)).size;
    const open = items.some((i) => i.cat === "openings" && tlTone("openings", h.states?.[i.id]?.state) === "open");
    return { ...base, state: items.length ? "ok" : "empty", items, counts, alerts, alertId: active[0]?.id, open, range };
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

  // Where the marks of the picture end: before the zoom button of a mini card, near the edge without one.
  _edge() {
    return this.constructor.tag.endsWith("-mini-card") ? 418 : 446;
  }

  // The illustrated header: the badge, the title, `sub` and the pill on the left, the entrance hall at the right, a 10 px
  // parquet strip edge to edge.
  _banner(m, sub, status) {
    const c = this._config;
    const nav = c.navigation_path;
    const night = this._night();
    const d = new Date(m.now);
    const edge = this._edge();
    const entries = headEntries(m.items, m.alertId, edge);
    const alert = m.alerts > 0;
    const drawn = entries.map(({ x, r, tone }) => ({ x, r, tone }));
    const scene = bannerScene({ night, state: { drawn, alert, edge }, draw: (k) => timelineScene(k, { entries: drawn, alert, edge }), marks: timelineMarks(entries, (t) => this._time(t)) });
    const chip = `<span class="bpill" title="${rcEsc(status.text)}" aria-label="${rcEsc(status.text)}"><span class="bdot"></span><span class="bpt">${rcEsc(status.text)}</span></span>`;
    return `
      <div class="banner${night ? " night" : ""}">
        <div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
          <div class="badge"><ha-icon icon="mdi:timeline-clock-outline"></ha-icon></div>
          <div class="tt"><div class="trow"><div class="title">${rcEsc(m.name)}</div>${chip}</div>${sub}</div>
        </div>
        ${scene}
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

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill's place, on the banner and on the classic header (see tlPlacePill).
  _measurePill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      tlPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
    fitScene(this.shadowRoot, ".head :is(.title, .subt, .bpill, .evt)", 0.55);
    clearText(this.shadowRoot, ".head :is(.title, .subt, .bpill, .evt)");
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

  _replayStop() {
    clearInterval(this._replayTimer);
    this._replayTimer = undefined;
    this._playing = false;
  }

  _replayToggle(m) {
    if (this._playing) {
      this._replayStop();
      this._render();
      return;
    }
    const times = m?.range?.times;
    if (!times?.length) return;
    if (this._replayAt == null || this._replayAt >= times.at(-1)) this._replayAt = times[0];
    this._playing = true;
    this._replayTimer = setInterval(() => {
      const cur = this._items?.range?.times;
      if (!cur?.length) {
        this._replayStop();
        this._render();
        return;
      }
      const next = cur.find((t) => t > this._replayAt);
      if (next == null) {
        this._replayStop();
        this._render();
        return;
      }
      this._replayAt = next;
      this._render();
    }, 900);
    this._render();
  }

  _replayBar(m) {
    if (this._config.show_replay === false || !m.range) return "";
    const active = this._replayAt != null;
    const cur = active ? Math.min(Math.max(this._replayAt, m.range.min), m.range.max) : m.range.max;
    const when = active ? this._time(cur) : this._t("replay_live");
    const playLabel = this._t(this._playing ? "replay_pause" : "replay_play");
    const liveBtn = active ? `<button class="rb" data-k="replay-live">${rcEsc(this._t("replay_live"))}</button>` : "";
    return `<div class="replay${active ? " on" : ""}">
      <div class="rhead">
        <span class="rtitle">${rcEsc(this._t("replay_label"))}</span>
        <span class="rwhen">${rcEsc(when)}</span>
        <button class="rb${this._playing ? " on" : ""}" data-k="replay-play" aria-pressed="${!!this._playing}">${rcEsc(playLabel)}</button>
        ${liveBtn}
      </div>
      <input class="rslider" data-k="replay-slider" type="range" min="${m.range.min}" max="${m.range.max}" step="1000" value="${cur}" aria-label="${rcEsc(this._t("replay_label"))}">
    </div>`;
  }

  _replayView(m) {
    if (this._config.show_replay === false || this._replayAt == null || !m.range) return "";
    const snap = tlReplay(m.items, this._replayAt, this._hass, this._t("replay_other"));
    if (!snap.groups.length) return "";
    return `<div class="rrooms">${snap.groups
      .map(
        (g) => `<div class="rroom">
          <div class="gh">${rcEsc(g.room)}</div>
          <div class="rgrid">${g.items
            .map(
              (it) => `<button class="rtile t-${it.tone}" data-id="${rcEsc(it.id)}">
                <span class="ei"><ha-icon icon="${rcEsc(it.icon)}"></ha-icon></span>
                <span class="rx"><span class="en">${rcEsc(it.title)}</span><span class="es">${rcEsc(it.line)}</span></span>
              </button>`,
            )
            .join("")}</div>
        </div>`,
      )
      .join("")}</div>`;
  }

  // The entries shown (filtered, folded, the first `max_events` unless "Show all"), grouped by part of the day.
  _list(m) {
    const f = this._cat(m);
    const limit = this._config.show_replay !== false && this._replayAt != null ? this._replayAt : null;
    let rows = m.items.filter((i) => (f === "all" || i.cat === f) && (limit == null || i.t <= limit));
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
    if (!this._changed([m.state, m.items, m.alerts, m.open, dark, night, minute, this._filter, this._all, this._replayAt, !!this._playing])) return;
    const status = this._status(m);
    const head = c.illustration !== false ? this._banner(m, this._sub(), status) : this._plainHead(m, this._sub(), status);
    const body =
      m.state === "ok"
        ? `${this._filters(m)}${this._replayBar(m)}${this._replayView(m)}${this._list(m)}`
        : `<div class="box none">${rcEsc(this._t(m.state === "loading" ? "loading" : m.state === "error" ? "error" : "nothing"))}</div>`;
    this._paint(status.level, head + body, "", `${dark ? " dk" : ""}`);
    this._fitPill();
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll(".ev[data-id], .rtile[data-id]") || []) rcOn(b, "click", () => rcMoreInfo(this, b.dataset.id));
    for (const b of root.querySelectorAll(".fp") || [])
      rcOn(b, "click", () => {
        this._filter = b.dataset.f;
        this._all = false;
        this._render();
      });
    rcOn(root.querySelector('[data-k="replay-play"]'), "click", () => this._replayToggle(this._items));
    rcOn(root.querySelector('[data-k="replay-live"]'), "click", () => {
      this._replayStop();
      this._replayAt = null;
      this._render();
    });
    rcOn(root.querySelector(".rslider"), "input", (ev) => {
      this._replayStop();
      this._replayAt = Number(ev.target.value);
      this._render();
    });
    rcOn(root.querySelector(".more"), "click", () => {
      this._all = !this._all;
      this._render();
    });
  }

  static styles = `${SCENE_STYLES}
    .banner .marks { color: #fff; }
    .banner .marks span { font-size: 10.5px; font-weight: 500; color: var(--bs); }
    .banner .marks .big { font-size: 11.5px; font-weight: 700; color: var(--bt); }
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
    .fp:focus-visible, .ev:focus-visible, .more:focus-visible, .rb:focus-visible, .rtile:focus-visible, .rslider:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .replay { margin-top: 10px; padding: 8px 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); display: flex; flex-direction: column; gap: 6px; }
    .rhead { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .rtitle { font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--secondary-text-color); }
    .rwhen { font-size: 12.5px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; margin-right: auto; }
    .replay.on .rwhen { color: color-mix(in srgb, var(--rc-info) 60%, var(--primary-text-color, #212121)); }
    .rb { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; min-height: 28px;
          padding: 0 12px; border-radius: 18px; font-size: 13px; font-weight: 500; color: var(--primary-text-color); background: transparent;
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
    .rb:hover { background: color-mix(in srgb, var(--rc-info) 8%, transparent); border-color: color-mix(in srgb, var(--rc-info) 40%, transparent); }
    .rb.on { color: color-mix(in srgb, var(--rc-info) 40%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--rc-info) 60%, transparent); }
    .rslider { width: 100%; margin: 0; accent-color: var(--rc-info); cursor: pointer; }
    .rrooms { margin-top: 6px; }
    .rgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
    .rtile { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px;
             background: var(--secondary-background-color, rgba(127,127,127,.08)); min-width: 0; }
    .rtile:hover { background: color-mix(in srgb, var(--t) 10%, var(--secondary-background-color, rgba(127,127,127,.08))); }
    .rx { flex: 1; min-width: 0; display: flex; flex-direction: column; }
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
              background: #f6ecdf;
              --bt: #0d2a45; --bs: #3b5b78; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(200px, 56%); }
    .banner.night { background: #2a2521; --bt: #fff; --bs: rgba(255,255,255,.78); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.7); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    /* --sw is the width the text leaves the picture, --sk the picture's scale (SCENE_STYLES). */
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; }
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
    /* Narrower cards: the hall is drawn smaller (75 %, then 55 % of its height). */
    @container (max-width: 420px) { .banner { --sw: 150px; --sk: .84; } }
    @container (max-width: 340px) { .banner { --sw: 112px; --sk: .7; } ha-card.bn > .banner .scene { display: none; } ha-card.bn > .banner .head { padding-right: 34px; } }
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

const TL_HELPERS = ["title", "entities", "exclude", "hours_to_show", "max_events", "fold", "show_replay", "zoom", "language"];

const TimelineCardEditor = rcEditor({
  card: TimelineCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_filters", "show_replay", "fold", "illustration", "animations"]),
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
      this._fill(`lvl-${status.level} bn${dark ? " dk" : ""}`, this._banner(m, line, status));
    else
      this._paintMini({ level: status.level, icon: "mdi:timeline-clock-outline", status: status.text, chips: line, cls: dark ? " dk" : "", bindChips: false, title: m.name });
    const root = this.shadowRoot;
    if (banner && c.navigation_path) rcBindNav(root.querySelector(".head"), c.navigation_path);
    for (const el of root.querySelectorAll(".evt[data-id]")) rcOn(el, "click", () => rcMoreInfo(this, el.dataset.id));
    this._fitPill();
  }
}

const TimelineMiniCardEditor = rcEditor({
  card: TimelineMiniCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_filters", "fold", "illustration", "animations", "zoom"]),
});

rcRegister(TimelineMiniCard, TimelineMiniCardEditor, "Timeline Mini Card", "The last thing that happened at home and how many today, with a zoom to the full timeline");
