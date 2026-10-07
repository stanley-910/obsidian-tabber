import { App, PluginSettingTab, Setting } from 'obsidian';
import type TabberPlugin from './main';

export type OrderingMode = 'mru' | 'layout';

export interface TabberSettings {
	ordering: OrderingMode;
	preview: boolean;
	/** Hold the trigger modifier this long (ms) and the modal goes sticky. */
	stickyHoldMs: number;
	skipPinned: boolean;
	includeSidebars: boolean;
	sameWindowOnly: boolean;
	/** Bare Tab / Shift+Tab cycle panes while focus is inside a sidebar. */
	sidebarTabCycling: boolean;
	/** Characters used for jump labels, best keys first. */
	hintKeys: string;
}

export const DEFAULT_SETTINGS: TabberSettings = {
	ordering: 'mru',
	preview: true,
	stickyHoldMs: 500,
	skipPinned: false,
	includeSidebars: false,
	sameWindowOnly: true,
	sidebarTabCycling: true,
	hintKeys: 'asdfghjklqwertyuiopzxcvbnm',
};

export class TabberSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: TabberPlugin
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName('Tab ordering')
			.setDesc('Order of tabs in the switcher list.')
			.addDropdown((d) =>
				d
					.addOption('mru', 'Most recently used')
					.addOption('layout', 'Layout order')
					.setValue(this.plugin.settings.ordering)
					.onChange(async (value) => {
						this.plugin.settings.ordering = value as OrderingMode;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Preview tabs')
			.setDesc(
				'Activate the selected tab in the background while the switcher is open. Enter then simply keeps you there; exiting restores the tab you came from.'
			)
			.addToggle((t) =>
				t
					.setValue(this.plugin.settings.preview)
					.onChange(async (value) => {
						this.plugin.settings.preview = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Hold-to-stick delay')
			.setDesc(
				'Hold the trigger modifier longer than this (milliseconds) and the switcher stays open after release. Release sooner and it commits immediately.'
			)
			.addSlider((s) =>
				s
					.setLimits(100, 1500, 50)
					.setDynamicTooltip()
					.setValue(this.plugin.settings.stickyHoldMs)
					.onChange(async (value) => {
						this.plugin.settings.stickyHoldMs = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Skip pinned tabs')
			.setDesc('Leave pinned tabs out of the switcher.')
			.addToggle((t) =>
				t
					.setValue(this.plugin.settings.skipPinned)
					.onChange(async (value) => {
						this.plugin.settings.skipPinned = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Include sidebar tabs')
			.setDesc('List tabs from the left and right sidebars too.')
			.addToggle((t) =>
				t
					.setValue(this.plugin.settings.includeSidebars)
					.onChange(async (value) => {
						this.plugin.settings.includeSidebars = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Current window only')
			.setDesc('Only list tabs from the window the switcher was opened in.')
			.addToggle((t) =>
				t
					.setValue(this.plugin.settings.sameWindowOnly)
					.onChange(async (value) => {
						this.plugin.settings.sameWindowOnly = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName('Jump').setHeading();

		new Setting(containerEl)
			.setName('Hint keys')
			.setDesc(
				'Characters for jump labels, best keys first. Earlier characters become single-key labels; later ones prefix two-key labels when there are more tabs than keys.'
			)
			.addText((t) =>
				t
					.setPlaceholder(DEFAULT_SETTINGS.hintKeys)
					.setValue(this.plugin.settings.hintKeys)
					.onChange(async (value) => {
						this.plugin.settings.hintKeys = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName('Sidebars').setHeading();

		new Setting(containerEl)
			.setName('Tab cycles sidebar panes')
			.setDesc(
				'While focus is in a sidebar, Tab and Shift+Tab move to its next and previous pane. A sidebar with one pane keeps native Tab.'
			)
			.addToggle((t) =>
				t
					.setValue(this.plugin.settings.sidebarTabCycling)
					.onChange(async (value) => {
						this.plugin.settings.sidebarTabCycling = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
