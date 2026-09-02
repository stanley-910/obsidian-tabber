# Tabber

A tab switcher for Obsidian, built from scratch. A filterable vertical
list of open tabs, most-recently-used or layout ordering, vim-style
navigation, and live background preview of the selected tab.

## Usage

Bind hotkeys to the two commands (nothing is bound by default):

- **Tabber: Cycle forward** — suggested `Ctrl+Tab`
- **Tabber: Cycle backward** — suggested `Ctrl+Shift+Tab`

Press and release quickly to jump straight to the previous tab. Hold the
modifier a little longer (500 ms by default) and the switcher **sticks**
open so you can keep navigating, type to filter, or manage tabs.

| Keys                              | Action                                   |
| --------------------------------- | ---------------------------------------- |
| `Ctrl+Tab` / `Tab` / `Ctrl+J` / `↓` | selection down                         |
| `Ctrl+Shift+Tab` / `Shift+Tab` / `Ctrl+K` / `↑` | selection up               |
| typed text                        | fuzzy-filter the list                    |
| `Enter`                           | switch to the selected tab               |
| `Ctrl+S`                          | switch, without letting go of `Ctrl`     |
| `Cmd+Enter`                       | open the selected tab in a split to the right |
| `Alt+X`                           | close the selected tab, stay in the switcher |
| `Shift+Enter` / `Esc`             | cancel, return to the tab you came from  |

With **preview** on (the default) the selected tab is shown behind the
switcher as you move, so `Enter` just keeps you where you already are.

Rows show the tab title with its folder and tags beneath. Non-note views
(canvas, Excalidraw, graph, …) show their type icon after the name. A file
open in several tabs is listed once.

## Settings

- **Tab ordering** — most recently used (default) or layout order.
- **Preview tabs** — activate the selection in the background while open.
- **Hold-to-stick delay** — how long to hold the modifier before the
  switcher stays open after release.
- **Skip pinned tabs**, **Include sidebar tabs**, **Current window only**.

## Install

Manual: download `main.js`, `manifest.json` and `styles.css` from the
latest release into `<vault>/.obsidian/plugins/tabber/`, then enable
Tabber under **Settings → Community plugins**.

## Development

```
npm install
npm run dev     # watch build
npm run build   # typecheck + production build
npm run lint
```

For local testing, symlink `main.js`, `manifest.json` and `styles.css`
from this repo into `<vault>/.obsidian/plugins/tabber/`.

See `SPEC.md` for the interaction model and architecture. Scaffolded from
the official obsidian-sample-plugin template.
