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
- **Hint keys**: jump label alphabet, best keys first (default
  `asdfghjklqwertyuiopzxcvbnm`).
- **Tab cycles sidebar panes**: on/off (default on).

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

## Opening from outside the list

The origin is the leaf holding keyboard focus (falling back to the active
leaf), not `workspace.activeLeaf`, which goes stale. When the origin is not
in the list — focus in a sidebar with sidebars excluded, or a skipped pinned
tab — the first forward step lands on the first row rather than the second.
Committing or reverting onto a sidebar leaf reveals it and restores the
remembered focus element (see Sidebar focus).

Modifier tracking is registered on every window, popouts included, so
release-to-commit works in a popped-out window.

## Sidebar focus

Merged from the former Side Focus plugin.

- **Toggle left / right sidebar focus**: focus in that sidebar → most
  recent editor leaf; otherwise expand the dock if collapsed and enter its
  most recent leaf. Never collapses.
- **Tab / Shift+Tab** (capturing keydown, not a hotkey, since `Tab` must
  still indent in the editor): while focus is inside a dock with two or more
  panes, move to the next / previous pane, wrapping. Any Ctrl/Cmd/Alt passes
  through. Setting: **Tab cycles sidebar panes** (default on).
- **Focus memory**: a capturing `focusin` records, per sidebar leaf
  (`WeakMap`, `WeakRef`), the last focused element. Entering a leaf restores
  it; a re-rendered text field is re-found by shape; otherwise focus goes to
  the first non-text focusable element, or the view container.

## Jump to tab

- Targets: every leaf whose `tabHeaderEl` (internal) has a nonzero rect
  inside its tab bar's visible area. Ordered by group — main window,
  right dock, popouts, left dock — then top, then left.
- Labels are prefix-free: the first characters of the alphabet are single
  keys; only as many trailing characters as needed become two-key
  prefixes. Past alphabet² targets the rest go unlabelled.
- Badges are `position: fixed` in each header's own document, placed once.
  A capturing keydown on the invoking window narrows them; exact match →
  `landOn`. Esc, a non-label key, a modifier chord (not swallowed),
  mousedown, window blur, or `layout-change` cancels. Re-invoking toggles off.
- Sidebar Tab cycling stands down while hints or any modal are open, so a
  leader-key modal (e.g. Spacekeys) can bind `Tab` from inside a sidebar.

## Architecture

- `src/main.ts` — plugin entry: commands, settings load, global key
  handling across all windows.
- `src/session.ts` — `SwitchSession`: snapshots ordered leaves at open,
  owns selection index, preview/commit/revert. One session per modal open.
- `src/modal.ts` — `SwitcherModal`: rendering, filter input, key routing.
  Dumb view; delegates all state to the session.
- `src/ordering.ts` — ordering strategies (MRU, layout).
- `src/leaves.ts` — dock geometry and "where is focus" helpers.
- `src/sidebar.ts` — sidebar toggles, pane cycling, `landOn`.
- `src/hints.ts` — `HintSession` and label generation for Jump to tab.
- `src/memory.ts` — `FocusMemory`: last focused element per sidebar leaf.
- `src/settings.ts` — settings tab + defaults.
