import { Notice, Plugin } from 'obsidian';
import { sideOfFocus } from './leaves';
import { HintSession } from './hints';
import { FocusMemory } from './memory';
import { SwitchSession } from './session';
import {
	DEFAULT_SETTINGS,
	TabberSettings,
	TabberSettingTab,
} from './settings';
import { enterLeaf, nextPane, toggleSidebarFocus } from './sidebar';

// Shift is excluded: it is part of the backward binding and of Shift+Tab
// navigation, so it can never be the hold-to-release modifier.
const HOLD_MODIFIER_KEYS = new Set(['Control', 'Meta', 'Alt']);

export default class TabberPlugin extends Plugin {
	settings!: TabberSettings;
	/** Where focus last was inside each sidebar view. */
	readonly memory = new FocusMemory(this.app);
	private session: SwitchSession | null = null;
	private hints: HintSession | null = null;
	private heldModifiers = new Set<string>();
	private trackedWindows = new WeakSet<Window>();

	async onload() {
		await this.loadSettings();
		this.addSettingTab(new TabberSettingTab(this.app, this));

		this.addCommand({
			id: 'cycle-forward',
			name: 'Cycle forward',
			callback: () => this.cycle(1),
		});
		this.addCommand({
			id: 'cycle-backward',
			name: 'Cycle backward',
			callback: () => this.cycle(-1),
		});
		this.addCommand({
			id: 'jump-to-tab',
			name: 'Jump to tab',
			callback: () => this.jump(),
		});
		this.addCommand({
			id: 'toggle-left-sidebar-focus',
			name: 'Toggle left sidebar focus',
			callback: () =>
				void toggleSidebarFocus(this.app, 'left', this.memory),
		});
		this.addCommand({
			id: 'toggle-right-sidebar-focus',
			name: 'Toggle right sidebar focus',
			callback: () =>
				void toggleSidebarFocus(this.app, 'right', this.memory),
		});

		// Sidebars only exist in the main window, so these two listeners need
		// no popout coverage. Capture phase: some views stop these events
		// from bubbling.
		this.registerDomEvent(window, 'focusin', this.memory.onFocusIn, {
			capture: true,
		});
		this.registerDomEvent(window, 'keydown', this.onSidebarTab, {
			capture: true,
		});

		// Modifier tracking has to follow the switcher into popout windows,
		// whose key events never reach the main window.
		this.trackModifiersIn(window);
		this.registerEvent(
			this.app.workspace.on('window-open', (_, win) =>
				this.trackModifiersIn(win)
			)
		);
		this.app.workspace.onLayoutReady(() => {
			// Popouts already open when the plugin was enabled.
			this.app.workspace.iterateAllLeaves((leaf) =>
				this.trackModifiersIn(leaf.view.containerEl.win)
			);
		});
	}

	onunload(): void {
		// Don't strand an open switcher when the plugin is disabled.
		this.session?.revert();
		this.hints?.cancel();
	}

	/** Pressing the jump hotkey again while hints are up dismisses them. */
	private jump(): void {
		if (this.hints) {
			this.hints.cancel();
			return;
		}
		const hints = new HintSession(this);
		this.hints = hints;
		if (!hints.start()) {
			this.hints = null;
		}
	}

	onHintsEnd(hints: HintSession): void {
		if (this.hints === hints) {
			this.hints = null;
		}
	}

	/** Hint characters from settings; falls back if fewer than two distinct. */
	hintAlphabet(): string {
		const chars = [...new Set(this.settings.hintKeys.toLowerCase())]
			.filter((c) => c.trim() !== '')
			.join('');
		return chars.length >= 2 ? chars : DEFAULT_SETTINGS.hintKeys;
	}

	/**
	 * Track physically-held modifiers so a triggered cycle command can tell
	 * which modifier chord invoked it and watch for its release.
	 */
	private trackModifiersIn(win: Window): void {
		if (this.trackedWindows.has(win)) {
			return;
		}
		this.trackedWindows.add(win);
		this.registerDomEvent(
			win,
			'keydown',
			(evt) => this.trackModifier(evt, true),
			{ capture: true }
		);
		this.registerDomEvent(
			win,
			'keyup',
			(evt) => this.trackModifier(evt, false),
			{ capture: true }
		);
		// Losing window focus swallows keyup events; treat it as release.
		this.registerDomEvent(win, 'blur', () => {
			this.heldModifiers.clear();
			this.session?.onModifierReleased(this.heldModifiers);
		});
	}

	private trackModifier(evt: KeyboardEvent, down: boolean): void {
		if (!HOLD_MODIFIER_KEYS.has(evt.key)) {
			return;
		}
		if (down) {
			this.heldModifiers.add(evt.key);
		} else {
			this.heldModifiers.delete(evt.key);
			this.session?.onModifierReleased(this.heldModifiers);
		}
	}

	/**
	 * Tab / Shift+Tab cycle the dock's panes, but only while the keyboard is
	 * already inside a dock — Tab has to keep indenting in the editor, so this
	 * cannot be an Obsidian hotkey (those are global). Any modifier other than
	 * Shift is left alone, which keeps Ctrl+Tab for the switcher.
	 *
	 * The keystroke is only swallowed once there is somewhere to cycle to, so a
	 * one-pane sidebar keeps native tab navigation.
	 *
	 * Focus stays in the sidebar while a modal or jump hints are up, but Tab
	 * then belongs to them: a leader-key modal (Spacekeys) binding Tab, or the
	 * modal's own field navigation. This listener runs first, in window
	 * capture, so it has to step aside explicitly.
	 */
	private readonly onSidebarTab = (evt: KeyboardEvent): void => {
		if (
			!this.settings.sidebarTabCycling ||
			evt.key !== 'Tab' ||
			evt.ctrlKey ||
			evt.metaKey ||
			evt.altKey
		) {
			return;
		}
		if (this.hints || activeDocument.querySelector('.modal-container')) {
			return;
		}
		const side = sideOfFocus(this.app);
		if (!side) {
			return;
		}
		const target = nextPane(this.app, side, evt.shiftKey ? -1 : 1);
		if (!target) {
			return;
		}
		evt.preventDefault();
		evt.stopPropagation();
		void enterLeaf(this.app, target, this.memory);
	};

	private cycle(direction: 1 | -1): void {
		if (this.session) {
			this.session.move(direction);
			return;
		}
		const session = new SwitchSession(this);
		if (!session.viable) {
			new Notice('Only one tab open — nothing to switch to.');
			return;
		}
		this.session = session;
		session.start(direction, this.heldModifiers);
	}

	onSessionEnd(session: SwitchSession): void {
		if (this.session === session) {
			this.session = null;
		}
	}

	async loadSettings() {
		const stored = (await this.loadData()) as
			| Partial<TabberSettings>
			| null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, stored);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
