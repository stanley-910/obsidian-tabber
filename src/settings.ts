import { App, PluginSettingTab, Setting } from 'obsidian';
import type TabStackPlugin from './main';

export type OrderingMode = 'mru' | 'layout';

export interface TabStackSettings {
	ordering: OrderingMode;
	preview: boolean;
	/** Modal opacity (percent) while a background preview is showing. */
	previewDim: number;
	skipPinned: boolean;
	includeSidebars: boolean;
	sameWindowOnly: boolean;
}

export const DEFAULT_SETTINGS: TabStackSettings = {
	ordering: 'mru',
	preview: true,
	previewDim: 50,
	skipPinned: false,
	includeSidebars: false,
	sameWindowOnly: true,
};

export class TabStackSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private plugin: TabStackPlugin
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
			.setName('Switcher opacity while previewing')
			.setDesc(
				'How visible the switcher stays while a preview is showing (percent).'
			)
			.addSlider((s) =>
				s
					.setLimits(10, 100, 5)
					.setDynamicTooltip()
					.setValue(this.plugin.settings.previewDim)
					.onChange(async (value) => {
						this.plugin.settings.previewDim = value;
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
	}
}
