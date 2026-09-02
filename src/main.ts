import { Notice, Plugin } from 'obsidian';
import { SwitchSession } from './session';
import {
	DEFAULT_SETTINGS,
	TabberSettings,
	TabberSettingTab,
} from './settings';

// Shift is excluded: it is part of the backward binding and of Shift+Tab
// navigation, so it can never be the hold-to-release modifier.
const HOLD_MODIFIER_KEYS = new Set(['Control', 'Meta', 'Alt']);

export default class TabberPlugin extends Plugin {
	settings!: TabberSettings;
	private session: SwitchSession | null = null;
	private heldModifiers = new Set<string>();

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

		// Track physically-held modifiers so a triggered cycle command can
		// tell which modifier chord invoked it and watch for its release.
		this.registerDomEvent(
			window,
			'keydown',
			(evt) => this.trackModifier(evt, true),
			{ capture: true }
		);
		this.registerDomEvent(
			window,
			'keyup',
			(evt) => this.trackModifier(evt, false),
			{ capture: true }
		);
		// Losing window focus swallows keyup events; treat it as release.
		this.registerDomEvent(window, 'blur', () => {
			this.heldModifiers.clear();
			this.session?.onModifierReleased(this.heldModifiers);
		});
	}

	onunload(): void {
		// Don't strand an open switcher when the plugin is disabled.
		this.session?.revert();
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
