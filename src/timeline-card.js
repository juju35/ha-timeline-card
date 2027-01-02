/**
 * timeline-card / timeline-mini-card: what happened at home today. Home Assistant's logbook over the day (or the last
 * hours), told in episodes (a return, a departure, a cleaning, an alert, what happened in a room) or drawn room by room,
 * with a cursor to go back in time, and the whole list of entries behind a button.
 * https://github.com/juju35/ha-timeline-card
 */

// How often the logbook is read again (ms), and how often "8 minutes ago" is redrawn.
const TL_REFRESH = 60 * 1000;

// Where a moment falls on the line of time, in %.
const tlShare = (t, { min, max }) => Math.round(Math.min(1, Math.max(0, (t - min) / (max - min))) * 1e4) / 100;

// Where a span goes on it, at least `px` wide inside the line.
const tlPlace = (from, to, range, px) => `left:min(${tlShare(from, range)}%,100% - ${px}px);width:${Math.round((tlShare(to, range) - tlShare(from, range)) * 100) / 100}%`;
// "Living room TV" in the living room's line: "TV".
const tlWithoutRoom = (title, room) => {
  const rest = room && title.toLowerCase().startsWith(room.toLowerCase()) ? title.slice(room.length).trim() : "";
  return rest ? rest[0].toUpperCase() + rest.slice(1) : title;
};

// A line holds a few hundred marks at most: of those at the same place (within `gap` %) in the same colour, one is drawn.
const tlThin = (list, range, gap = 0.4) => {
  const last = new Map();
  return [...list]
    .sort((a, b) => a.from - b.from)
    .filter((e) => {
      const at = last.get(e.tone);
      if (at && tlShare(e.to, range) - at.end < gap) return false;
      last.set(e.tone, { end: tlShare(e.to, range) });
      return true;
    });
};

// Intl's formatters are slow to make: one of each kind per language.
const tlFormats = new Map();
const tlFormat = (Kind, lang, options) => {
  const key = `${Kind.name} ${lang} ${JSON.stringify(options)}`;
  if (!tlFormats.has(key)) tlFormats.set(key, new Kind(lang, options));
  return tlFormats.get(key);
};
// "Relive the day" goes from the first entry to the last in this many steps at most.
const TL_PLAY_STEPS = 60;
// A finger has to move this far sideways (px) to drag the cursor: the page still scrolls from the lines.
const TL_DRAG_PX = 6;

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

// On each line, the items that would touch one of those kept (the last in the line first, they matter most) are hidden, and
// the labels stay inside the line. Every item is measured before any is changed: one layout for all of them. A line
// already done at this width is left alone (`rcFit`, gone with its items when it is written again).
const tlKeepApart = (lines, width) => {
  const todo = [...lines].filter((line) => line.rcFit !== width || !line.children[0]?.rcSeen);
  const all = todo.map((line) => ({ line, marks: line.classList.contains("pts"), items: [...line.children].reverse() }));
  for (const { items } of all)
    for (const n of items) {
      n.rcSeen = true;
      if (n.style.visibility) n.style.visibility = "";
      if (n.style.marginLeft) n.style.marginLeft = "";
    }
  const read = all.map(({ line, items }) => [line.getBoundingClientRect(), items.map((n) => n.getBoundingClientRect())]);
  for (const [l, { line, marks, items }] of all.entries()) {
    const [frame, boxes] = read[l];
    if (!frame.width) continue;
    line.rcFit = width;
    const gap = marks ? -4 : 5;
    const kept = [];
    for (const [i, n] of items.entries()) {
      const off = marks ? 0 : Math.max(0, frame.left - boxes[i].left) - Math.max(0, boxes[i].right - frame.right);
      const left = boxes[i].left + off;
      const right = boxes[i].right + off;
      if (off) n.style.marginLeft = `${off}px`;
      if (kept.some((k) => left < k.right + gap && right > k.left - gap)) n.style.visibility = "hidden";
      else kept.push({ left, right });
    }
  }
};

// ── Card ─────────────────────────────────────────────────────────────────────
class TimelineCard extends RcCard {
  static tag = "timeline-card";
  static i18n = TL_I18N;
  static defaults = { illustration: true, animations: true, illustration_theme: "auto", show_subtitle: true, view: "episodes", show_views: true, max_episodes: 4, show_filters: true, show_replay: true, fold: true, max_events: 12 };

  static getStubConfig() {
    return {};
  }

  // About 50 px each: the header, the views, the line and the buttons, then the episodes.
  getCardSize() {
    return 6 + 2 * (this._viewNow() === "rooms" ? 3 : this._maxEpisodes());
  }

  _maxEpisodes() {
    return Math.max(1, Math.round(Number(this._config?.max_episodes) || 4));
  }

  connectedCallback() {
    super.connectedCallback?.();
    this._timer ??= setInterval(() => this._render(), TL_REFRESH);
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
      this._fitFrame = requestAnimationFrame(() => {
        this._held = 0;
        this._fitPill();
      });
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
    if (this._seekFrame) cancelAnimationFrame(this._seekFrame);
    this._seekFrame = undefined;
    this._drag = null;
    // Left (another view): back to the configured view, the episodes, the first events, every category and live mode.
    this._replayStop();
    this._replayAt = null;
    this._all = false;
    this._filter = "all";
    this._view = null;
    this._events = false;
    this._opened = null;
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

  // The logbook over the window, through the WebSocket (`logbook/get_events`), else the REST API. Read once in full, then
  // only from two minutes before the last reading (the recorder writes a little late): the day is not read again and
  // again. A reading that fails keeps what the card already has.
  async _fetch(key, start) {
    const h = this._hass;
    if (this._busy) return;
    this._busy = true;
    const ids = this._config.entities || [];
    const had = this._log?.key === key ? this._log.list : null;
    const now = Date.now();
    const since = had ? Math.max(start, this._log.at - 2 * TL_REFRESH) : start;
    const from = new Date(since).toISOString();
    const to = new Date(now).toISOString();
    let list = null;
    try {
      if (h.callWS) list = await h.callWS({ type: "logbook/get_events", start_time: from, end_time: to, ...(ids.length ? { entity_ids: ids } : {}) });
      else list = await h.callApi("GET", `logbook/${encodeURIComponent(from)}?end_time=${encodeURIComponent(to)}${ids.length ? `&entity=${ids.join(",")}` : ""}`);
    } catch {
      list = null;
    } finally {
      this._busy = false;
    }
    if (!Array.isArray(list)) this._log = { key, at: had ? this._log.at : now, tried: now, list: had };
    else {
      const between = (entries, min, max) => entries.filter((e) => ((t) => t >= min && t < max)(tlEntry(e)?.t));
      this._log = { key, at: now, tried: now, list: had ? [...between(had, start, since), ...between(list, since, Number.POSITIVE_INFINITY)] : list };
    }
    this._render();
  }

  // The entries of the logbook `list` since `start`, newest first, each with its category, tone, icon, text, room and part
  // of the day. Worked out again only for a new reading, or when what it depends on has changed: Home Assistant updates
  // the card several times a second.
  _entries(list, start) {
    const h = this._hass;
    const c = this._config;
    return rcMemo((this._memo ||= {}), "entries", [list, start, c, this._lang(), h.entities, h.devices, h.areas, h.formatEntityState], () => {
      const only = c.entities?.length ? new Set(c.entities) : null;
      // What does not change from one entry of an entity to the next; null when it is left out.
      const known = new Map();
      const about = (id) => {
        if ((only && !only.has(id)) || (c.exclude || []).some((p) => tlMatch(id, p))) return null;
        const so = h.states?.[id];
        const area = tlArea(h, id);
        return { so, cat: tlCategory(id, so), deviceClass: tlClass(so), room: area?.name || "", roomType: placeOf(area) };
      };
      const items = [];
      for (const raw of list) {
        const e = tlEntry(raw);
        if (!e || e.t < start) continue;
        if (!known.has(e.id)) known.set(e.id, about(e.id));
        const entity = known.get(e.id);
        if (!entity) continue;
        const { so, ...shared } = entity;
        items.push({
          ...shared,
          id: e.id,
          t: e.t,
          tone: tlTone(shared.cat, e.state),
          icon: tlIcon(e.id, so, e.state),
          title: e.name || so?.attributes?.friendly_name || e.id,
          line: e.message || (so && h.formatEntityState ? h.formatEntityState(so, e.state) : e.state),
          rawState: e.state,
          part: tlPart(e.t),
          domain: tlDomain(e.id) || e.domain,
        });
      }
      return items.sort((a, b) => b.t - a.t);
    });
  }

  // What the card shows: the entries, how many of each category, the active alerts and the line of time. `now` is the
  // minute under way: nothing moves within it.
  _collect() {
    const h = this._hass;
    const c = this._config;
    const clock = Date.now();
    const minute = Math.floor(clock / 60000) * 60000;
    const start = this._start(minute);
    // The last hours start a little later every minute: only midnight's start belongs in the key, else it never matches.
    const key = JSON.stringify([c.entities || [], c.hours_to_show || 0, Number(c.hours_to_show) > 0 ? 0 : start]);
    const log = this._log;
    const stale = !log || log.key !== key || clock - log.tried >= TL_REFRESH;
    if (this._visible() && stale && !globalThis.document?.hidden && (h.callWS || h.callApi)) this._fetch(key, start);
    const base = { name: c.title || (Number(c.hours_to_show) > 0 ? this._t("title_hours", { n: Number(c.hours_to_show) }) : this._t("title")), now: minute, items: [], counts: {}, alerts: 0 };
    if (!log || log.key !== key) return { ...base, state: "loading" };
    if (!log.list) return { ...base, state: "error" };
    const items = this._entries(log.list, start);
    const fixed = rcMemo(this._memo, "counts", [items], () => ({
      counts: Object.fromEntries(TL_CATS.map((k) => [k, items.filter((i) => i.cat === k).length])),
      alertIds: [...new Set(items.filter((i) => i.cat === "alerts").map((i) => i.id))],
      times: [...new Set(items.filter((i) => i.id && i.rawState).map((i) => i.t))].sort((a, b) => a - b),
    }));
    // The alerts still active: an alert entity whose current state is an alert.
    const alerts = fixed.alertIds.filter((id) => tlTone("alerts", h.states?.[id]?.state) === "alert").length;
    const now = Math.max(minute, items[0]?.t ?? 0);
    // The line of time: from the hour of the first entry (or the start of the last hours) to now.
    const first = Number(c.hours_to_show) > 0 ? start : new Date(items.at(-1)?.t ?? now).setMinutes(0, 0, 0);
    return { ...base, now, state: items.length ? "ok" : "empty", items, counts: fixed.counts, alerts, range: { min: Math.min(first, now - 60000), max: now, times: fixed.times } };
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
      return tlFormat(Intl.DateTimeFormat, this._lang(), { hour: "numeric", minute: "2-digit" }).format(new Date(t));
    } catch {
      return new Date(t).toTimeString().slice(0, 5);
    }
  }

  _date(t) {
    try {
      return tlFormat(Intl.DateTimeFormat, this._lang(), { weekday: "long", day: "numeric", month: "long" }).format(new Date(t));
    } catch {
      return new Date(t).toDateString();
    }
  }

  // "8 minutes ago", "now".
  _ago(t, now) {
    const min = Math.round((now - t) / 60000);
    try {
      const f = tlFormat(Intl.RelativeTimeFormat, this._lang(), { numeric: "auto" });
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
    if (this._at(m) != null) return { text: `${this._t("replay_label")} · ${this._time(this._at(m))}`, level: "open" };
    return { text: this._tn("events", m.items.length), level: m.items.length ? "open" : "idle" };
  }

  // The moment looked at (ms), nothing live.
  _at(m) {
    if (this._config.show_replay === false || this._replayAt == null || !m.range) return null;
    return Math.min(Math.max(this._replayAt, m.range.min), m.range.max);
  }

  // The episodes: all of them for the line of time, and those known at the moment looked at.
  _story(m) {
    const at = this._at(m);
    const all = rcMemo((this._memo ||= {}), "episodes", [m.items, m.now], () => tlEpisodes(m.items, m.now));
    return { at, all, seen: at == null ? all : tlEpisodes(m.items.filter((i) => i.t <= at), at) };
  }

  // The illustrated header: the badge, the title, `sub` and the pill on the left, the place of the current episode at the
  // right, a 10 px parquet strip edge to edge.
  _banner(m, sub, status, story) {
    const nav = this._config.navigation_path;
    const night = this._night();
    const e = story.seen[0];
    const spec = sceneOf(e);
    const alert = m.alerts > 0;
    // An active alert: its icon on a red disc, in a light that pulses (HTML, so that only its opacity is redrawn).
    const icon = alert && (story.all.find((x) => x.kind === "alert" && x.ongoing)?.main.icon || "mdi:alert");
    const marks = icon ? `<span class="beacon" style="${markAt(398, 24)}"></span><span class="al" style="${markAt(398, 24)}"><ha-icon icon="${rcEsc(icon)}"></ha-icon></span>` : "";
    const scene = bannerScene({ wall: placeWall(spec), night, state: spec, draw: (k) => `<g transform="translate(352 80)">${placeSvg(k, spec)}</g>`, marks });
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
  // drawing meanwhile, or a page scrolled to its end would move up. Going back in time, where each moment has more or
  // less to show, the card only grows: the page and the buttons under the finger stay where they are.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    const card = this.shadowRoot?.querySelector("ha-card.hold");
    if (card?.style) {
      this._held ||= this._fitHeight || 0;
      card.style.minHeight = `${this._held}px`;
      // One more episode, or what was still on, only where there is room for it.
      const spare = card.querySelector(".spare");
      if (spare && card.offsetHeight > this._held) spare.style.display = "none";
      this._held = Math.max(this._held, card.offsetHeight);
    } else if (this._held) {
      this._held = 0;
      const live = this.shadowRoot.querySelector("ha-card");
      if (live?.style) live.style.minHeight = "";
    }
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
    tlKeepApart(this.shadowRoot?.querySelectorAll?.(".names, .pts, .hours") || [], this.offsetWidth);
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
      const done = cur.findLastIndex((t) => t <= this._replayAt);
      const next = done === cur.length - 1 ? null : cur[Math.min(done + Math.ceil(cur.length / TL_PLAY_STEPS), cur.length - 1)];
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

  // To the previous or the next episode (`way`: -1, 1).
  _replayStep(m, way) {
    this._replayStop();
    const at = this._at(m) ?? m.now;
    const times = this._story(m).all.map((e) => e.from).sort((a, b) => a - b);
    const next = way < 0 ? times.findLast((t) => t < at) : times.find((t) => t > at);
    this._replayAt = next ?? (way < 0 ? (times[0] ?? null) : null);
    this._render();
  }

  // "41 min", "3 hr 31 min", in the card's language.
  _span(ms) {
    const min = Math.max(0, Math.round(ms / 60000));
    const unit = (n, u) => {
      try {
        return tlFormat(Intl.NumberFormat, this._lang(), { style: "unit", unit: u, unitDisplay: "short" }).format(n);
      } catch {
        return `${n} ${u === "hour" ? "h" : "min"}`;
      }
    };
    return [min >= 60 && unit(Math.floor(min / 60), "hour"), (min % 60 || min < 60) && unit(min % 60, "minute")].filter(Boolean).join(" ");
  }

  // What an episode is called, in full and on the line of time.
  _epName(e) {
    const people = e.items.filter((i) => i.domain === "person").map((i) => i.title);
    const who = (e.kind === "cleaning" ? [e.main.title] : [...new Set(people)]).map((n) => ` · ${n}`).join("");
    if (e.kind === "room") {
      const one = new Set(e.items.map((i) => i.id || i.title)).size === 1;
      return { long: one ? e.main.title : e.room || e.main.title, short: e.room || e.main.title };
    }
    if (e.kind === "alert") return { long: e.main.title, short: this._t("ep_alert") };
    return { long: `${this._t(`ep_${e.kind}`)}${who}`, short: this._t(e.kind === "cleaning" ? "ep_cleaning" : `ep_${e.kind}_short`) };
  }

  _when(e) {
    return e.ongoing || e.to - e.from < 60000 ? this._time(e.from) : `${this._time(e.from)} – ${this._time(e.to)}`;
  }

  // One episode: its place, its time, its name, how long it took and where, then the latest state of what took part.
  _episode(e, current) {
    const name = this._epName(e).long;
    const latest = [...new Map([...e.items].reverse().map((i) => [i.id || i.title, i])).values()].sort((a, b) => b.t - a.t);
    const chips = latest.slice(0, 3).map((i) => `<span class="ch t-${i.tone}"><ha-icon icon="${rcEsc(i.icon)}"></ha-icon><span>${rcEsc(latest.length > 1 && i.title !== name ? `${i.title} · ${i.line}` : i.line)}</span></span>`);
    if (latest.length > 3) chips.push(`<span class="ch t-idle"><span>+${latest.length - 3}</span></span>`);
    const long = e.to - (e.ongoing ? e.since : e.from);
    const facts = [e.room !== name && e.room, long >= 60000 && this._span(long)].filter(Boolean).join(" · ");
    const h = new Date(e.from).getHours() + new Date(e.from).getMinutes() / 60;
    // The same from one reading to the next, when new entries join the episode.
    const key = `${e.kind}-${e.from}-${e.items.at(-1).id}`;
    const open = this._opened === key;
    const rows = open ? `<div class="gr eprows">${e.items.map((r, i) => this._row(r, i === e.items.length - 1)).join("")}</div>` : "";
    return `<button class="ep t-${e.tone}${current ? " now" : ""}" data-key="${rcEsc(key)}" aria-expanded="${open}">
      <span class="pic">${vignette(sceneOf(e), h < 7.5 || h >= 17.5)}</span>
      <span class="epx"><span class="epw">${rcEsc(this._when(e))}</span><span class="epn">${rcEsc(name)}</span>${facts ? `<span class="epf">${rcEsc(facts)}</span>` : ""}<span class="chs">${chips.join("")}</span></span>
    </button>${rows}`;
  }

  // The cursor over a line of time: its bar, its time, and what moves it: a range input for the keyboard, and the whole
  // line for a pointer (on iOS a range input only follows a finger put on its thumb).
  _cursor(m, at) {
    const live = at == null;
    const text = live ? this._t("replay_live") : this._time(at);
    const input = this._config.show_replay === false ? "" : `<input class="rslider" data-k="replay-slider" type="range" min="${m.range.min}" max="${m.range.max}" step="60000" value="${live ? m.range.max : at}" aria-label="${rcEsc(this._t("replay_label"))}" aria-valuetext="${rcEsc(text)}"><div class="scrub" data-key="scrub"></div>`;
    return `<i class="cur"></i><span class="bub">${rcEsc(text)}</span>${input}`;
  }

  // A mouse moves the cursor at once; a finger taps the line, or drags it sideways.
  _bindScrub(el) {
    rcOn(el, "pointerdown", (ev) => {
      if (ev.button !== 0) return;
      const mouse = ev.pointerType !== "touch";
      this._drag = { x: ev.clientX, on: mouse };
      if (!mouse) return;
      el.setPointerCapture(ev.pointerId);
      this._seek(ev.clientX);
    });
    rcOn(el, "pointermove", (ev) => {
      if (!this._drag) return;
      this._drag.on ||= Math.abs(ev.clientX - this._drag.x) > TL_DRAG_PX;
      if (this._drag.on) this._seek(ev.clientX);
    });
    rcOn(el, "pointerup", (ev) => {
      if (this._drag) this._seek(ev.clientX);
      this._drag = null;
    });
    // The page scrolls instead.
    rcOn(el, "pointercancel", () => {
      this._drag = null;
    });
  }

  // The moment under `x` (px in the page), once per frame at most; live at the end of the line.
  _seek(x) {
    this._seekX = x;
    this._seekFrame ??= requestAnimationFrame(() => {
      this._seekFrame = undefined;
      const box = this.shadowRoot.querySelector(".scrub")?.getBoundingClientRect();
      const range = this._items?.range;
      if (!box?.width || !range) return;
      const share = (this._seekX - box.left) / box.width;
      this._goTo(range.min + Math.max(0, share) * (range.max - range.min), range);
    });
  }

  _goTo(t, { max }) {
    this._replayStop();
    const at = Math.round(t / 60000) * 60000;
    this._replayAt = at >= max ? null : at;
    this._render();
  }

  // The day on one line, its episodes on it. Only the cursor moves in replay: the rest is a fixed part (_fixed).
  _track(m, { at, all }) {
    const [marks, names] = rcMemo(this._memo, "track", [all, m.range.min, this._lang()], () => {
      const line = tlThin(all.map((e) => ({ ...e, to: e.mark })), m.range);
      const middle = (e) => (tlShare(e.from, m.range) + tlShare(e.mark, m.range)) / 2;
      return [
        line.map((e) => `<i class="seg t-${e.tone}" style="${tlPlace(e.from, e.mark, m.range, 7)}"></i>`).join(""),
        line.map((e) => `<span style="left:${middle(e)}%">${rcEsc(this._epName(e).short)}</span>`).join(""),
      ];
    });
    const x = tlShare(at ?? m.now, m.range);
    return `<div class="track" style="--x:${x}%;--n:${at == null ? 2 : x / 100}"><div class="bar"><i class="done"></i></div>${this._fixed("line", `<div class="in">${marks}</div>`)}${this._cursor(m, at)}${this._fixed("names", names)}</div>`;
  }

  // One line per room and per person, the episodes in bands behind them.
  _rooms(m, { at, all, seen }) {
    const now = at ?? m.now;
    const px = (t) => tlShare(t, m.range);
    const [lanes, rows, hours] = rcMemo(this._memo, "rooms", [all, m.range.min, this._lang()], () => {
      const list = tlLanes(m.items, this._t("replay_other"));
      const bands = tlThin(all.map((e) => ({ ...e, to: e.mark })), m.range).map((e) => `<i class="band t-${e.tone}" style="${tlPlace(e.from, e.mark, m.range, 14)}"></i>`);
      const drawn = list.map((l) => {
        // Of the entries at the same place on the line, the latest.
        const marks = [];
        for (const i of l.items) if ((i.tone !== "idle" || l.person) && !(marks[0] && px(marks[0].t) - px(i.t) < 1)) marks.unshift(i);
        const spans = tlThin(tlSpans(l.items, m.now), m.range).map((s) => `<i class="seg t-${s.tone}" style="${tlPlace(s.from, s.to, m.range, 7)}"></i>`);
        return `<div class="row"><i class="rail"></i>${spans.join("")}<div class="pts">${marks.map((i) => `<span class="pt2 t-${i.tone}" style="left:${px(i.t)}%"><ha-icon icon="${rcEsc(i.icon)}"></ha-icon></span>`).join("")}</div></div>`;
      });
      return [list, bands.join("") + drawn.join(""), this._hours(m.range)];
    });
    const labels = lanes.map((l) => {
      // The latest state of each entity by then, one that is on or open first.
      const known = new Set();
      const latest = l.items.filter((i) => i.t <= now && !known.has(i.id) && known.add(i.id));
      const main = latest.find(epActive) || latest[0];
      const line = main ? (l.person ? main.line : `${tlWithoutRoom(main.title, l.name)} · ${main.line}`) : "";
      return `<button class="lane t-${main?.tone ?? "idle"}" data-key="${rcEsc(`lane-${l.key}`)}" data-e="${rcEsc((main || l.items[0]).id)}" title="${rcEsc(line)}"><span class="en">${rcEsc(l.name)}</span><span class="es">${rcEsc(line)}</span></button>`;
    });
    const e = seen[0];
    const on = e ? `<i class="band on t-${e.tone}" style="${tlPlace(e.from, e.mark, m.range, 14)}"></i>` : "";
    return `<div class="rooms"><div class="lanes">${labels.join("")}</div><div class="plot" style="--x:${px(now)}%;--n:${at == null ? 2 : px(now) / 100}">${on}${this._cursor(m, at)}${this._fixed("rows", `<div class="in">${rows}</div>`)}${this._fixed("hours", hours)}</div></div>`;
  }

  // The hours under the lines, five or six at most (the days over several days).
  _hours({ min, max }) {
    const step = [1, 2, 3, 4, 6, 12, 24, 48].find((h) => (max - min) / (h * 3600000) <= 6);
    // From midnight, on the clock: a day of 23 or 25 hours keeps its round hours.
    const d = new Date(min);
    d.setHours(0, 0, 0, 0);
    const text = step >= 24 ? { weekday: "short" } : { hour: "numeric" };
    let out = "";
    for (; d.getTime() <= max; d.setHours(d.getHours() + step)) {
      if (d.getTime() >= min) out += `<span style="left:${tlShare(d.getTime(), { min, max })}%">${rcEsc(tlFormat(Intl.DateTimeFormat, this._lang(), text).format(d))}</span>`;
    }
    return out;
  }

  // What is still on or open, outside the episodes shown above it.
  _still(m, at) {
    const on = tlReplay(m.items, at ?? m.now).filter((i) => epActive(i) && i.cat !== "people" && i.tone !== "alert").slice(0, 3);
    if (!on.length) return "";
    return `<div class="still${at == null ? "" : " spare"}"><span class="lab">${rcEsc(this._t("ongoing"))}</span>${on.map((i) => `<button class="ch t-${i.tone}" data-id="${rcEsc(i.id)}"><ha-icon icon="${rcEsc(i.icon)}"></ha-icon><span>${rcEsc(`${i.title} · ${this._span((at ?? m.now) - i.t)}`)}</span></button>`).join("")}</div>`;
  }

  // The state of the house at the moment looked at: the last nine entities to have changed by then.
  _snapshot(m, at) {
    const tiles = tlReplay(m.items, at).slice(0, 9).map(
      (it) => `<button class="rtile t-${it.tone}" data-id="${rcEsc(it.id)}"><span class="ei"><ha-icon icon="${rcEsc(it.icon)}"></ha-icon></span><span class="rx"><span class="en">${rcEsc(it.title)}</span><span class="es">${rcEsc(it.line)}</span></span></button>`,
    );
    return tiles.length ? `<div class="lab">${rcEsc(this._t("home_at", { time: this._time(at) }))}</div><div class="rgrid">${tiles.join("")}</div>` : "";
  }

  _viewNow() {
    return this._view || (this._config.view === "rooms" ? "rooms" : "episodes");
  }

  _views() {
    if (this._config.show_views === false) return "";
    const v = this._viewNow();
    const tab = (k, icon) => `<button class="fp vw${v === k ? " on" : ""}" data-v="${k}" aria-pressed="${v === k}"><ha-icon icon="${icon}"></ha-icon>${rcEsc(this._t(`view_${k}`))}</button>`;
    return `<div class="views">${tab("episodes", "mdi:book-open-variant")}${tab("rooms", "mdi:chart-gantt")}</div>`;
  }

  // Under the episodes: live, relive the day and the whole list; in replay, the episodes one by one and back to live.
  _controls(m, at) {
    const round = (k, icon, label) => `<button class="rb ro" data-k="${k}" title="${rcEsc(label)}" aria-label="${rcEsc(label)}"><ha-icon icon="${icon}"></ha-icon></button>`;
    const list = `<button class="rb" data-k="events" aria-expanded="${!!this._events}">${rcEsc(this._events ? this._t("show_less") : this._tn("events", m.items.length))}</button>`;
    if (at != null)
      return `<div class="ctl"><span class="steps">${round("prev", "mdi:skip-previous", this._t("ep_prev"))}${round("replay-play", this._playing ? "mdi:pause" : "mdi:play", this._t(this._playing ? "replay_pause" : "replay_play"))}${round("next", "mdi:skip-next", this._t("ep_next"))}</span>${this._events ? list : ""}<button class="rb" data-k="replay-live"><ha-icon icon="mdi:broadcast"></ha-icon>${rcEsc(this._t("replay_live"))}</button></div>`;
    const play = this._config.show_replay === false || !m.range.times.length ? "<span></span>" : `<button class="rb" data-k="replay-play"><ha-icon icon="mdi:play"></ha-icon>${rcEsc(this._t("replay_day"))}</button>`;
    return `<div class="ctl">${play}${list}</div>`;
  }

  // The episodes or the rooms, the whole list in the place of the episodes once asked for.
  _body(m, story) {
    const { at, seen } = story;
    const rooms = this._viewNow() === "rooms";
    const line = rooms ? this._rooms(m, story) : this._track(m, story);
    if (this._events) return `${this._views()}${line}${this._filters(m)}${this._list(m)}${this._controls(m, at)}`;
    const shown = seen.slice(0, rooms || at != null ? 1 : this._maxEpisodes()).map((e, i) => this._episode(e, i === 0)).join("");
    const before = !rooms && at != null ? `${this._snapshot(m, at)}${seen[1] ? `<div class="lab">${rcEsc(this._t("just_before"))}</div>${this._episode(seen[1], false)}${seen[2] ? `<div class="spare">${this._episode(seen[2], false)}</div>` : ""}` : ""}` : "";
    return `${this._views()}${line}${at == null || rooms ? this._still(m, at) : ""}<div class="eps">${shown}${before}</div>${this._controls(m, at)}`;
  }

  // The entries shown (filtered, folded, the first `max_events` unless "Show all"), grouped by part of the day.
  _list(m) {
    const f = this._cat(m);
    const limit = this._at(m);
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
    if (!this._changed([m.state, this._reading(m), m.alerts, dark, night, m.now, this._filter, this._all, this._replayAt, !!this._playing, this._view, !!this._events, this._opened])) return;
    const status = this._status(m);
    const story = this._story(m);
    const head = c.illustration !== false ? this._banner(m, this._sub(), status, story) : this._plainHead(m, this._sub(), status);
    const body =
      m.state === "ok"
        ? this._body(m, story)
        : `<div class="box none">${rcEsc(this._t(m.state === "loading" ? "loading" : m.state === "error" ? "error" : "nothing"))}</div>`;
    // Only when the card shows something else: nothing to write, to bind or to measure otherwise.
    if (this._paint(status.level, head + body, "", `${dark ? " dk" : ""}${story.at != null ? " hold" : ""}`)) this._fitPill();
  }

  // A number for the entries shown, a new one when they are worked out again: cheaper to compare than the entries.
  _reading(m) {
    if (m.items !== this._readItems) {
      this._readItems = m.items;
      this._readings = (this._readings || 0) + 1;
    }
    return this._readings;
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll(".ev[data-id], .rtile[data-id], .still [data-id]") || []) rcOn(b, "click", () => rcMoreInfo(this, b.dataset.id));
    for (const b of root.querySelectorAll(".lane") || []) rcOn(b, "click", () => rcMoreInfo(this, b.dataset.e));
    for (const b of root.querySelectorAll(".ep") || [])
      rcOn(b, "click", () => {
        this._opened = this._opened === b.dataset.key ? null : b.dataset.key;
        this._render();
      });
    for (const b of root.querySelectorAll(".vw") || [])
      rcOn(b, "click", () => {
        this._view = b.dataset.v;
        this._render();
      });
    rcOn(root.querySelector('[data-k="events"]'), "click", () => {
      this._events = !this._events;
      this._all = false;
      this._render();
    });
    rcOn(root.querySelector('[data-k="prev"]'), "click", () => this._replayStep(this._items, -1));
    rcOn(root.querySelector('[data-k="next"]'), "click", () => this._replayStep(this._items, 1));
    for (const b of root.querySelectorAll(".fp[data-f]") || [])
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
    rcOn(root.querySelector(".rslider"), "input", (ev) => this._goTo(Number(ev.target.value), this._items.range));
    const scrub = root.querySelector(".scrub");
    if (scrub) this._bindScrub(scrub);
    rcOn(root.querySelector(".more"), "click", () => {
      this._all = !this._all;
      this._render();
    });
  }

  static styles = `${SCENE_STYLES}
    .banner .marks { color: #fff; }
    .beacon { width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(closest-side, rgba(229,57,53,.55), rgba(229,57,53,.25) 45%, transparent); }
    .al { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #e53935; box-shadow: 0 0 0 2px #fff; }
    .al ha-icon { --mdc-icon-size: 15px; }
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
    .fp:focus-visible, .ev:focus-visible, .more:focus-visible, .rb:focus-visible, .rtile:focus-visible, .ep:focus-visible, .lane:focus-visible, .still .ch:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .rb { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; min-height: 28px;
          padding: 0 12px; border-radius: 18px; font-size: 13px; font-weight: 500; color: var(--primary-text-color); background: transparent;
          border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); }
    .rb:hover { background: color-mix(in srgb, var(--rc-info) 8%, transparent); border-color: color-mix(in srgb, var(--rc-info) 40%, transparent); }
    .rb.on { color: color-mix(in srgb, var(--rc-info) 40%, var(--primary-text-color, #212121)); border-color: color-mix(in srgb, var(--rc-info) 60%, transparent); }
    .rb { gap: 6px; min-height: 36px; }
    .rb ha-icon, .vw ha-icon { --mdc-icon-size: 18px; }
    .rb.ro { width: 36px; padding: 0; border-radius: 50%; }
    .ctl { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-top: 12px; }
    .steps { display: flex; gap: 6px; }
    .views { display: flex; gap: 6px; margin-top: 12px; }
    .vw { flex: 1; justify-content: center; min-height: 36px; padding: 0 8px; }
    .lab { font-size: 12px; font-weight: 600; color: var(--secondary-text-color); }
    /* The line of time and the lines of the rooms: the cursor's bar, its time above, and the range input over them all. */
    .track, .plot { position: relative; --k: color-mix(in srgb, var(--c) 82%, #000); }
    .track { height: 56px; margin-top: 12px; }
    .bar { position: absolute; left: 0; right: 0; top: 27px; height: 10px; border-radius: 5px; overflow: hidden; background: var(--rail); }
    ha-card { --rail: color-mix(in srgb, var(--primary-text-color, #212121) 10%, transparent); }
    .done { position: absolute; left: 0; width: var(--x); top: 0; bottom: 0; background: var(--rail); }
    .line { position: absolute; left: -12px; right: -12px; top: 27px; height: 10px; }
    .line > .in { position: absolute; inset: 0 12px; overflow: hidden; border-radius: 5px; }
    .seg { position: absolute; top: 0; bottom: 0; min-width: 7px; border-radius: 4px; background: var(--t); }
    /* What comes after the cursor is faded by a mask, which moves with it: nothing to write again. 12 px more on each side,
       for the marks at both ends. */
    .line, .rows { --m: linear-gradient(90deg, #000 calc(12px + (100% - 24px) * var(--n, 1)), rgba(0,0,0,.35) 0); -webkit-mask-image: var(--m); mask-image: var(--m); }
    .cur { position: absolute; left: var(--x); top: 18px; width: 2px; height: 26px; margin-left: -1px; background: var(--k); }
    .track > .cur::after { content: ""; position: absolute; left: -6px; top: 7px; width: 14px; height: 14px; box-sizing: border-box; border-radius: 50%; background: var(--k); border: 3px solid var(--ha-card-background, var(--card-background-color, #fff)); box-shadow: 0 0 0 1.5px var(--k); }
    .bub { position: absolute; top: 0; left: clamp(32px, var(--x), calc(100% - 32px)); transform: translateX(-50%); padding: 0 8px; border-radius: 10px; font-size: 11.5px; font-weight: 600;
           line-height: 20px; white-space: nowrap; color: #fff; background: var(--k); font-variant-numeric: tabular-nums; }
    .rslider { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; }
    .scrub { position: absolute; z-index: 2; inset: 0; cursor: ew-resize; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    .track:has(.rslider:focus-visible), .plot:has(.rslider:focus-visible) { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 6px; }
    .names, .hours { position: absolute; left: 0; right: 0; bottom: 0; height: 15px; }
    .names span, .hours span { position: absolute; transform: translateX(-50%); font-size: 11px; line-height: 15px; white-space: nowrap; color: var(--secondary-text-color); }
    .rooms { display: grid; grid-template-columns: minmax(84px, 27%) minmax(0, 1fr); gap: 10px; margin-top: 12px; }
    .lanes { padding-top: 28px; min-width: 0; }
    .lane { all: unset; box-sizing: border-box; cursor: pointer; display: flex; flex-direction: column; justify-content: center; width: 100%; height: 42px; padding: 0 4px; border-radius: 8px; }
    .lane:hover { background: color-mix(in srgb, var(--t) 8%, transparent); }
    .lane.t-alert { background: color-mix(in srgb, var(--t) 12%, transparent); }
    .lane .en { font-size: 13px; }
    .lane .es { font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .plot { padding: 28px 0 18px; }
    .rows { position: relative; z-index: 1; margin: 0 -12px; padding: 0 12px; }
    .plot > .cur { height: auto; bottom: 18px; }
    .row { position: relative; height: 42px; }
    .rail { position: absolute; left: 0; right: 0; top: 18px; height: 7px; border-radius: 4px; background: var(--rail); }
    .row .seg { top: 15px; bottom: auto; height: 13px; }
    .pts { position: absolute; z-index: 1; inset: 0; }
    .pt2 { position: absolute; top: 21px; width: 19px; height: 19px; transform: translate(-50%, -50%); border-radius: 50%; display: grid; place-items: center; color: #fff;
           background: var(--t); box-shadow: 0 0 0 2px var(--ha-card-background, var(--card-background-color, #fff)); }
    .pt2 ha-icon { --mdc-icon-size: 13px; }
    .band { position: absolute; top: 24px; bottom: 18px; min-width: 14px; border-radius: 7px; background: color-mix(in srgb, var(--t) 10%, transparent); }
    .rows > .in { position: relative; }
    .rows .band { top: -4px; bottom: 0; }
    .band.on { background: color-mix(in srgb, var(--t) 14%, transparent); }
    /* The episodes. */
    .eps { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
    .ep { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 10px;
          background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .ep:hover { background: color-mix(in srgb, var(--t) 8%, var(--secondary-background-color, rgba(127,127,127,.08))); }
    .ep.now { background: color-mix(in srgb, var(--t) 10%, transparent); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--t) 70%, transparent); }
    .pic { flex: none; width: 104px; height: 84px; border-radius: 8px; overflow: hidden; display: flex; }
    .pic svg { width: 100%; height: 100%; display: block; }
    .epx { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .epw { font-size: 12px; font-weight: 600; line-height: 16px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
    .ep.now .epw { color: color-mix(in srgb, var(--t) 55%, var(--primary-text-color, #212121)); }
    .epn { font-size: 14.5px; font-weight: 600; line-height: 19px; color: var(--primary-text-color); overflow-wrap: anywhere; }
    .epf { font-size: 12.5px; line-height: 17px; color: var(--secondary-text-color); }
    .chs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
    .ch { box-sizing: border-box; display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; height: 24px; padding: 0 9px 0 6px; border-radius: 12px; font-size: 11.5px; font-weight: 500;
          color: color-mix(in srgb, var(--t) 50%, var(--primary-text-color, #212121)); background: color-mix(in srgb, var(--t) 15%, transparent); }
    .ch.t-idle { color: var(--secondary-text-color); }
    .ch > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ch ha-icon { flex: none; --mdc-icon-size: 14px; }
    .still { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; }
    button.ch { border: 0; margin: 0; font-family: inherit; cursor: pointer; }
    .eprows { padding: 0 4px; }
    @container (max-width: 380px) { .pic { width: 80px; height: 65px; } .ep { gap: 10px; } }
    @container (max-width: 260px) { .pic { display: none; } .rooms { grid-template-columns: 70px minmax(0, 1fr); gap: 6px; } .vw ha-icon { display: none; } }
    .rgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 6px; }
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
    .lvl-alert .beacon { animation: rc-blink 1.6s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) { .lvl-alert .beacon { animation: none; } }
    /* Going back in time the card keeps its height (_fitPill), its buttons at the bottom. */
    ha-card { box-sizing: border-box; }
    ha-card.hold { display: flex; flex-direction: column; }
    ha-card.hold > * { flex: none; }
    ha-card.hold > .ctl { margin-top: auto; padding-top: 12px; }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const tlSchema = (booleans) => (lang) => [
  { name: "title", selector: { text: {} } },
  { name: "navigation_path", selector: { navigation: {} } },
  { name: "entities", selector: { entity: { multiple: true } } },
  { name: "exclude", selector: { entity: { multiple: true } } },
  { name: "hours_to_show", selector: { number: { min: 1, max: 168, step: 1, mode: "box" } } },
  { name: "view", selector: { select: { mode: "dropdown", options: ["episodes", "rooms"].map((value) => ({ value, label: rcT(TL_I18N, lang, `view_${value}`) })) } } },
  { name: "max_episodes", selector: { number: { min: 1, max: 20, step: 1, mode: "box" } } },
  { name: "max_events", selector: { number: { min: 1, max: 100, step: 1, mode: "box" } } },
  ...rcBooleans(...booleans),
  {
    name: "illustration_theme",
    selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(TL_I18N, lang, `ed_theme_${value}`) })) } },
  },
  ...rcAdvanced(TL_I18N, lang, "language"),
];

const TL_HELPERS = ["title", "entities", "exclude", "hours_to_show", "max_events", "fold", "show_replay", "max_episodes", "zoom", "language"];

const TimelineCardEditor = rcEditor({
  card: TimelineCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_views", "show_filters", "show_replay", "fold", "illustration", "animations"]),
});

rcRegister(TimelineCard, TimelineCardEditor, "Timeline Card", "What happened at home today: the logbook told in illustrated episodes, or room by room, with a cursor to go back in time");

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
    return this._zoomed ? super.getCardSize() : 2;
  }

  _drawMini(m) {
    const night = this._night();
    const dark = this._dark();
    if (!this._changed(["mini", m.state, this._reading(m), m.alerts, night, dark, m.now])) return;
    const e = m.items[0];
    const status = this._status(m);
    const text = e ? `${e.title} · ${e.line} · ${this._ago(e.t, m.now)}` : this._t(m.state === "ok" || m.state === "empty" ? "nothing" : m.state === "error" ? "error" : "loading");
    const line = `<button class="subt evt"${e?.id ? ` data-id="${rcEsc(e.id)}"` : ""} title="${rcEsc(text)}">${rcEsc(text)}</button>`;
    const c = this._config;
    // `illustration: false`: the plain mini card, like the full card's plain header.
    const banner = c.illustration !== false;
    const written = banner
      ? this._fill(`lvl-${status.level} bn${dark ? " dk" : ""}`, this._banner(m, line, status, this._story(m)))
      : this._paintMini({ level: status.level, icon: "mdi:timeline-clock-outline", status: status.text, chips: line, cls: dark ? " dk" : "", bindChips: false, title: m.name });
    if (!written) return;
    const root = this.shadowRoot;
    if (banner && c.navigation_path) rcBindNav(root.querySelector(".head"), c.navigation_path);
    for (const el of root.querySelectorAll(".evt[data-id]")) rcOn(el, "click", () => rcMoreInfo(this, el.dataset.id));
    this._fitPill();
  }
}

const TimelineMiniCardEditor = rcEditor({
  card: TimelineMiniCard,
  helpers: TL_HELPERS,
  schema: tlSchema(["show_title", "show_subtitle", "show_views", "show_filters", "fold", "illustration", "animations", "zoom"]),
});

rcRegister(TimelineMiniCard, TimelineMiniCardEditor, "Timeline Mini Card", "The last thing that happened at home and how many today, with a zoom to the full timeline");
