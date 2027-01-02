# ha-timeline-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-timeline-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-timeline-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-timeline-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-timeline-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-timeline-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-timeline-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-timeline-card)](https://github.com/juju35/ha-timeline-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-timeline-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/images/icon.svg" alt="Timeline Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-timeline-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/images/home_assistant.png" alt="Home Assistant" height="36">&nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/images/logbook.svg" alt="Logbook" height="36">
</p>

A Lovelace card that shows **what happened at home today**: Home Assistant's logbook told in illustrated episodes, or drawn room by room, with a cursor to go back in time.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-timeline-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Timeline](#screenshots) | `custom:timeline-card` | The day in illustrated episodes, or one line per room, with a cursor to go back in time and the whole list behind a button. |
| [Timeline mini](#timeline-mini) | `custom:timeline-mini-card` | How many entries today and the last one, with a zoom to the full timeline. |

| Episodes | By room |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-day.png" alt="Episodes" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-rooms.png" alt="By room" width="400"> |

## Features

- **Episodes**: the entries gathered into what happened, each with the picture of its place: someone back home, a departure, a cleaning, the home waking up, an alert (before everything else while it is active), and what happened in a room
- **By room**: one line per room and per person, with what was open, on or playing and for how long, and the episodes in bands behind
- **Home Replay**: drag the cursor along the line of time (or press *Relive the day*) to see the house as it was: the current episode, the state of each device, and the header's picture follow; the previous and next episodes are one tap away
- **Still on**: what is still open or on, and for how long
- **Tap an episode** to list its entries, and an entry to open its entity's details
- **The whole list**, behind the button with the number of events: grouped by part of the day, with filter pills by kind (*people*, *openings*, *devices*, *alerts*), repeats folded into one row with `×3`, and the first `max_events` rows before *Show all*
- **The colour of the state**: green at home or all clear, blue open (or in another zone), amber a device at work, violet a media playing, red an alert, grey at rest
- **Your choice of entities**: only some (`entities`), or all but some (`exclude`, with patterns such as `sensor.*`)
- **Illustrated header**: the place of the current episode (the front door, the house, the living room, a bedroom, the kitchen, a bathroom, an office, a garage), with an active alert in a red light that pulses; the dark theme brings the night
- **Mini card**: the title with the count (or the active alerts), then the last entry and how long ago; its zoom button opens the full timeline in place
- **Light on the dashboard**: the logbook is read once the card is on screen, then only its last minutes, every minute; the card is written again only when what it shows changes
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

The card reads Home Assistant's logbook, so it shows any entity the logbook records.

| | Integration | What the cards show |
|:---:|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/images/logbook.svg" alt="Logbook" height="16"> | [Logbook](https://www.home-assistant.io/integrations/logbook/) (built in) | Every state change and event of the day |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/images/home_assistant.png" alt="" height="16"> | [Person](https://www.home-assistant.io/integrations/person/), [binary sensors](https://www.home-assistant.io/integrations/binary_sensor/), [locks](https://www.home-assistant.io/integrations/lock/), [alarm panels](https://www.home-assistant.io/integrations/alarm_control_panel/) (built in) | People coming and going, doors and windows, leaks and smoke, the alarm |

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-timeline-card&category=plugin)

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-timeline-card` — Type: **Dashboard**
3. Open **Timeline Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you.

### Manual

1. Download `ha-timeline-card.js` and the `ha-timeline-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-timeline-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-timeline-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

Every option is in the visual editor; the patterns of `exclude` (`sensor.*`) are written in YAML. In YAML:

```yaml
# Everything the logbook recorded today
type: custom:timeline-card

# One line per room, without the two view buttons
type: custom:timeline-card
view: rooms
show_views: false

# A few entities over the last 24 hours, the first 6 episodes
type: custom:timeline-card
entities:
  - person.sam
  - binary_sensor.front_door
  - lock.front
  - alarm_control_panel.home
hours_to_show: 24
max_episodes: 6

# All but the noisy ones
type: custom:timeline-card
exclude:
  - sensor.*
  - automation.*
  - light.hallway

# Two lines on a phone dashboard
type: custom:timeline-mini-card
```

| Option | Type | Default | Description |
|---|---|---|---|
| `title` | string | `Today at home` | Both: card title (`Last N hours` with `hours_to_show`) |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: today's date under the title |
| `navigation_path` | string | | Both: a tap on the header opens this dashboard path |
| `view` | string | `episodes` | Both: the view the card opens on, `episodes` or `rooms` |
| `show_views` | boolean | `true` | Both: the two buttons that switch between the views |
| `max_episodes` | number | `4` | Both: episodes shown in the episodes view; the others stay on the line of time |
| `entities` | list | the whole logbook | Both: only these entities |
| `exclude` | list | | Both: entities left out; in YAML, patterns with `*` such as `sensor.*` or `*_battery` |
| `hours_to_show` | number | since midnight | Both: the last N hours instead (1 to 168) |
| `max_events` | number | `12` | Both: rows of the whole list shown before its *Show all* button |
| `fold` | boolean | `true` | Both: in the whole list, one row when an entity changes several times in a row |
| `show_filters` | boolean | `true` | Both: the filter pills of the whole list |
| `show_replay` | boolean | `true` | Both: Home Replay, the cursor that goes back in time (YAML only for the mini card) |
| `illustration` | boolean | `true` | Both: the illustrated header (`false`: the classic header) |
| `animations` | boolean | `true` | Both: the animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | string | `auto` | Both: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

## Screenshots

| Episodes | By room | An alert |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-day.png" alt="Episodes" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-rooms.png" alt="By room" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-alert.png" alt="An alert" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-day-dark.png" alt="Episodes, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-rooms-dark.png" alt="By room, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-alert-dark.png" alt="An alert, dark" width="400"> |

**Home Replay**: the house at the moment of the cursor, in both views.

| Replay | Replay by room |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-replay.png" alt="Replay" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-rooms-replay.png" alt="Replay by room" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-replay-dark.png" alt="Replay, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-rooms-replay-dark.png" alt="Replay by room, dark" width="400"> |

| The whole list | Openings only |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-events.png" alt="The whole list" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-filter.png" alt="Openings only" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-events-dark.png" alt="The whole list, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-filter-dark.png" alt="Openings only, dark" width="400"> |

| Nothing yet | Narrow |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-empty.png" alt="Nothing yet" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-empty-dark.png" alt="Nothing yet, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-narrow-dark.png" alt="Narrow, dark" width="300"> |

**Alert animation**: while an alert is active, the header's badge and the light behind the alert pulse.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-alert.gif" alt="Alert animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-alert-dark.gif" alt="Alert animation, dark" width="400"> |

### Timeline mini

| Today | An alert | Zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-day.png" alt="Mini, today" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-alert.png" alt="Mini, an alert" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-zoom.png" alt="Mini, zoomed in" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-day-dark.png" alt="Mini, today, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-alert-dark.png" alt="Mini, an alert, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-timeline-card/main/screenshots/tl-mini-zoom-dark.png" alt="Mini, zoomed in, dark" width="400"> |

## How it works

- **Logbook**: read through Home Assistant's WebSocket (`logbook/get_events`, or the REST API when there is no WebSocket) from local midnight, or from `hours_to_show` hours ago, to now; once the card is on screen, then only the last minutes, every minute
- **Episodes**: a *return* or a *departure* is a person who comes home or leaves (or the alarm armed away), with the doors, locks, alarm, lights and media around that moment; a *cleaning* goes from the vacuum's start to its dock; the home *wakes up* with the first lights, shutters or automations between 4 and 10 in the morning; the rest is gathered by room, entries less than 15 minutes apart
- **Places**: from the name of the entity's area in Home Assistant, else its icon, else the kind of entity
- **Kinds**: `person` and `device_tracker` are *people*; doors, windows, garage doors, `lock` and `cover` are *openings*; smoke, CO, gas, leak, safety, problem and tamper sensors, `alarm_control_panel` and `siren` are *alerts*; the rest are *devices*
- **Text**: the entity's name, then Home Assistant's own wording of the state (or the logbook's message, such as *triggered by time*)
- **Folding**: consecutive changes of the same entity within the same part of the day; the row shows the latest state
- **Status pill**: the active alerts (an alert entity whose current state is an alert) in red, else how many entries
- **Read only**: the card calls no action

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-timeline-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with a mock logbook into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from.

### Releasing

1. Bump `version` in `package.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-timeline-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `ha-timeline-card.js` and its translation files

## Translations

The card auto-detects the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-timeline-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
