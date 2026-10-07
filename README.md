# Tabber

Keyboard navigation for Obsidian tabs and sidebars, built from scratch.

- A tab switcher: a filterable vertical list of open tabs,
  most-recently-used or layout ordering, vim-style navigation, and live
  background preview of the selected tab.
- Sidebar focus: bounce keyboard focus between the editor and either
  sidebar, and cycle a sidebar's panes with `Tab`.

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

## Jump to tab

**Tabber: Jump to tab** puts a short label on every tab header you can
see — main tabs, popouts, and the icon tabs of open sidebars — like
Vimium's link hints or bufferline's pick mode. Type a label to land on
that tab. Nothing is bound by default; it works well behind a leader key.

- Labels follow screen position, so a stable layout keeps stable labels.
- Priority for single-key labels: main window, right sidebar, popouts,
  left sidebar. Two-key labels only appear once visible tabs outnumber
  the hint keys.
- `Backspace` undoes a character. `Esc`, any other key, a click, or
  pressing the command again dismisses. A Ctrl/Cmd/Alt chord dismisses
  and still runs.
- Collapsed sidebars and tabs scrolled out of an overflowing tab bar get
  no label.

## Sidebar focus

| Command | Behaviour |
| --- | --- |
| **Tabber: Toggle left sidebar focus** | Focus is in the left sidebar → focus the editor. Otherwise → open the left sidebar if collapsed, then focus it. |
| **Tabber: Toggle right sidebar focus** | Same, for the right sidebar. |

Neither command collapses a sidebar; use Obsidian's own "Toggle left
sidebar" for that. Nothing is bound by default.

While the keyboard is inside a sidebar, `Tab` and `Shift+Tab` move to the
next and previous pane of that sidebar, wrapping at the ends. Only bare
`Tab` / `Shift+Tab` are taken, so `Ctrl+Tab` still reaches the switcher. A
sidebar with a single pane keeps native `Tab`. The trade: inside a
multi-pane sidebar's search box, `Tab` cycles panes instead of leaving the
field. Turn this off under **Tab cycles sidebar panes**.

### Where focus lands in a sidebar

A sidebar view is two places: a search box at the top and a list of rows
below it, each with its own keybinds. Tabber remembers, per pane, the last
element that held focus and puts you back on it — whether you arrive by
the toggle, by `Tab`, or by switching to a sidebar tab with the switcher.
With nothing remembered yet it picks the first focusable element that is
*not* a text field, because the search box would swallow the row
shortcuts. Memory lasts for the session and survives collapsing the
sidebar, not a reload.

### Where focus is

`workspace.activeLeaf` reports the most recently *activated* leaf, which
can keep pointing at a sidebar after the cursor has returned to the
editor. Tabber reads the focused element instead, both for the sidebar
toggles and for the tab the switcher starts from.

## Settings

- **Tab ordering** — most recently used (default) or layout order.
- **Preview tabs** — activate the selection in the background while open.
- **Hold-to-stick delay** — how long to hold the modifier before the
  switcher stays open after release.
- **Skip pinned tabs**, **Include sidebar tabs**, **Current window only**.
- **Hint keys** — characters for jump labels, best first. Defaults to
  home row, top row, bottom row.
- **Tab cycles sidebar panes** — on by default.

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
