# Changelog

## 1.6.0 - 2027-01-02

### Features
- **The day in episodes**: the card is redrawn. The logbook is gathered into illustrated episodes: someone back home, a departure, a cleaning, the home waking up, an alert, and what happened in each room. Each one shows its place, its time, how long it took and what took part; a tap lists its entries.
- **By room**: a second view with one line per room and per person, showing what was open or on and for how long. Two buttons switch between the views; `view: rooms` opens the card on it, `show_views: false` removes the buttons.
- **One line of time**: the cursor of Home Replay now moves along the day itself, in both views, with buttons for the previous and the next episode. The header shows the place of the moment looked at.
- **Still on**: what is still open or on, and for how long.
- The whole list, with its filter pills, opens from the button with the number of events. `max_events`, `fold` and `show_filters` apply to it.
- `max_episodes`: how many episodes are shown (4 by default).

### Performance
- An update of Home Assistant costs next to nothing while the card shows the same: the entries are worked out again only for a new reading, and the card is written only when something it shows has changed.
- After the first reading, only the last minutes of the logbook are asked for, no longer the whole day every minute; nothing is asked for while the page is hidden.
- Dragging the cursor writes nothing in the lines under it, however long the logbook.

### Fixes
- Going back in time no longer moves the page up: the card keeps its height, and its buttons stay under the finger.
- A reading of the logbook that fails keeps the entries already shown, instead of an error in their place.
- The red light of an active alert pulses, as its badge does.

## 1.5.0 - 2027-01-02

### Features
- **Home Replay**: move a time slider (or press Play) through the recorded events already loaded from the logbook to reconstruct each device's state at that moment, grouped by Home Assistant room. Return to Live at any time. Controlled by `show_replay` (on by default on the full card, available in YAML and the visual editor).

## 1.4.1 - 2027-01-02

### Fixes
- With `hours_to_show`, the card no longer stays on "Loading…" while asking Home Assistant for the logbook without a pause: the logbook it reads is shown, and read again every minute.

## 1.4.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.3.2 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.3.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.3.0 - 2026-12-24

### Features

- The header has a plain wall behind the entries, instead of an entrance hall.

## 1.2.0 - 2026-12-24

### Features

- The header shows the timeline itself: the last entries of the day (five at most) on their line, with their icon, colour and time, the
  latest one larger. It was an entrance hall, with a clock and a door.
- With an active alert, its entry is the one put forward, in a red light that pulses.

### Fixes

- The picture fades where the text begins, so that a long title or status stays readable over it.

## 1.1.0 - 2026-12-22

### Features
- The illustrated header is redrawn as the entrance hall, day and night: a wall clock on time, the day's entries as a string of dots, a console and the front door.
- The lamp lights up for a recent entry, the door stands open on the garden while an opening is open, and an alarm light flashes for an active alert.
- The picture fades in right of the text, whatever the length of the title and the width of the card.

## 1.0.3 - 2026-12-13

### Fixes
- Mini card: `illustration: false` now applies to the collapsed view too. Only the expanded view honoured it: the collapsed card kept the illustrated header. It now shows the plain compact header — the timeline badge, the title, the event count and the last entry line — and the zoom button works as before.

## 1.0.2 - 2026-12-10

### Fixes
- Translations: a card built before its language file had loaded, and not yet on the page (the masonry view adds its cards one by one, a cached view keeps them detached, the iOS app's cold start), stayed in English. Every card given a config is now redrawn once the file is in, attached or not. A file that fails to load is fetched again after 1, 2, 4, 8 then 16 s, and the language picked in Home Assistant is fetched at once along with the page's.
- Buttons follow the ha-* charter: the filter pills and *Show all* are outlined on a see-through face (no tinted fill), the picked filter with an accent outline and accent text, 18 px radius, 13 px medium text.

## 1.0.1 - 2026-12-10

### Fixes
- Status pill: placed again whenever the card's width changes, even by a fraction of a pixel. The width was rounded, so a card crossing a CSS breakpoint by a quarter of a pixel kept the old placement, the title cut beside the label.
- Status pill: a title or a label cut by less than a pixel is now seen — their whole widths are measured from their text (fractional), not from the whole-pixel scroll and client widths.

## 1.0.0 - 2026-11-27

### Features
- First release: `timeline-card` and `timeline-mini-card`. What happened at home today, from Home Assistant's logbook (or over the last `hours_to_show` hours): entries grouped by part of the day, newest first, each in the colour of its state (home, open, active, alert, at rest) with its icon. Filter pills by kind (people, openings, devices, alerts) for the kinds that have entries; repeated changes of an entity folded into one row (`×3`); the first `max_events` rows, then *Show all*. `entities` and `exclude` (with patterns such as `sensor.*`) choose what is shown. An illustrated header whose clock shows the time, with lit windows for a recent entry, an open door while an opening is open and a red beacon for an active alert. The mini card shows the count and the last entry; its zoom button opens the full timeline. The logbook is read once the card is on screen, then every minute.
