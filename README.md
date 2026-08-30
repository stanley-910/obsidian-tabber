# TabStack

A configurable tab switcher for Obsidian, built from scratch. MRU or layout
ordering, a filterable vertical modal, vim-style navigation, and live
background preview of the selected tab.

See `SPEC.md` for the full interaction model. Highlights:

- Bind **Ctrl+Tab / Ctrl+Shift+Tab** to the `TabStack: Cycle forward /
  backward` commands. One press + release = instant switch to the previous
  tab. A second navigation step (or typing) makes the modal **sticky**.
- In the modal: type to fuzzy-filter, `Tab`/`Shift+Tab` or `Ctrl+J`/`Ctrl+K`
  to move, `Enter` or `Ctrl+S` to commit, `Shift+Enter`/`Esc` to return to
  the tab you came from.
- **Preview mode** (default on): the selected tab is activated behind the
  dimmed modal as you move, so `Enter` just keeps you where you already are.

## Development

```
npm install
npm run dev     # watch build
npm run build   # typecheck + production build
```

Built from the official obsidian-sample-plugin template.
