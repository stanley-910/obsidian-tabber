# Tabber — spec

A from-scratch Obsidian tab switcher. Not a fork of Vinzent03/tab-switcher.
Leverages native workspace APIs (`setActiveLeaf`, `leaf.activeTime`,
`iterateAllLeaves`, fuzzy search helpers) — no monkey-patching.

## Interaction model

`Ctrl+Tab` opens a vertical switcher modal listing open tabs. The modal is a
real filterable list, not just a flash-cycle overlay.

### Keymap (modal open)

| Keys                    | Action                                  |
| ----------------------- | --------------------------------------- |
| `Ctrl+Tab` / `Tab`      | selection down                          |
| `Ctrl+Shift+Tab` / `Shift+Tab` | selection up                     |
| `Ctrl+J` / `Ctrl+K`     | selection down / up (vim)               |
| `↓` / `↑`               | selection down / up                     |
| typed text              | fuzzy filter the list                   |
| `Enter`                 | commit — stay on selected tab           |
| `Cmd+Enter`             | open selected in a split right of origin |
| `Alt+X`                 | close selected tab, stay in switcher    |
| `Shift+Enter` / `Esc`   | exit — return to the original tab       |
| `Ctrl+S`                | commit while Ctrl is still held         |

Rows show the tab title with folder and tags breadcrumbs beneath
(switcher-plus style); tags are comma-separated. Regular notes get no
icon; special views (excalidraw, canvas, graph, …) show their type icon
after the name. A file open in several tabs is listed once — the most
recently used tab wins under MRU ordering.

### Preview mode (setting, on by default)

As the selection moves, the selected tab is activated **in the background**
(`setActiveLeaf` with `focus: false`) so you see the real tab behind the
modal; the backdrop is removed so the preview is fully visible (the modal
itself stays opaque — no dimming). `Enter` is then a no-op commit — you are
already on the tab. Exit restores the original leaf.

The modal sits top-center (quick-switcher style), no close button.

## Settings

- **Ordering**: MRU (default) | layout order (left→right, window order).
- **Preview**: on/off.
- **Hold-to-stick delay**: ms of modifier hold before the modal goes sticky
  (default 500).
- **Scope**: skip pinned tabs; include/exclude sidebars; same-window only.

## Modal lifetime

Stickiness is purely **time-based**. Opening the switcher with a held
modifier starts a timer (default 500 ms, configurable). Release the
modifier before it fires and the current selection is committed
immediately — regardless of how many navigation steps were taken. Still
holding when the timer fires makes the modal **sticky**: release is then a
no-op and only `Enter` / `Ctrl+S` (commit) or `Shift+Enter` / `Esc`
(revert) closes it. Opened with no modifier held (command palette), the
modal is sticky from the start. Typing a filter or closing a tab with
`Alt+X` also makes the modal sticky — deliberate engagement should never
be cut short by a modifier release.

`Ctrl+S` exists because in sticky mode Ctrl is often still held; it commits
without moving the hand to Enter.

`Cmd+Enter` opens the selected tab's view in a new vertical split beside
the tab the switcher was opened from. `Alt+X` closes the selected tab in
place; if the origin tab is closed this way, cancelling lands on the
current selection instead.

Losing window focus counts as a modifier release (keyup events are
swallowed), so an un-stuck switcher commits on blur. Disabling the plugin
while the switcher is open cancels it.

## Architecture

- `src/main.ts` — plugin entry: commands, settings load, global key handling.
- `src/session.ts` — `SwitchSession`: snapshots ordered leaves at open,
  owns selection index, preview/commit/revert. One session per modal open.
- `src/modal.ts` — `SwitcherModal`: rendering, filter input, key routing.
  Dumb view; delegates all state to the session.
- `src/ordering.ts` — ordering strategies (MRU, layout).
- `src/settings.ts` — settings tab + defaults.
