import {
	FileView,
	getAllTags,
	Modal,
	renderMatches,
	setIcon,
	TFile,
} from 'obsidian';
import type TabberPlugin from './main';
import type { SwitchSession } from './session';

export class SwitcherModal extends Modal {
	private inputEl!: HTMLInputElement;
	private listEl!: HTMLElement;

	constructor(
		private plugin: TabberPlugin,
		private session: SwitchSession
	) {
		super(plugin.app);
		// The session decides which leaf gets focus after close; the
		// modal must not restore focus to the pre-open element on top.
		this.shouldRestoreSelection = false;
		this.registerKeys();
	}

	private registerKeys(): void {
		// Cycle keys are registered on the modal scope so they work while
		// the modal is open regardless of what hotkey (if any) the user
		// bound to the cycle commands; the scope consumes the event, so a
		// matching user hotkey cannot double-fire the command.
		this.scope.register([], 'Tab', (evt) => {
			evt.preventDefault();
			this.session.move(1);
			return false;
		});
		this.scope.register(['Shift'], 'Tab', (evt) => {
			evt.preventDefault();
			this.session.move(-1);
			return false;
		});
		this.scope.register(['Ctrl'], 'Tab', (evt) => {
			evt.preventDefault();
			this.session.move(1);
			return false;
		});
		this.scope.register(['Ctrl', 'Shift'], 'Tab', (evt) => {
			evt.preventDefault();
			this.session.move(-1);
			return false;
		});
		this.scope.register(['Ctrl'], 'J', () => {
			this.session.move(1);
			return false;
		});
		this.scope.register(['Ctrl'], 'K', () => {
			this.session.move(-1);
			return false;
		});
		this.scope.register([], 'ArrowDown', (evt) => {
			evt.preventDefault();
			this.session.move(1);
			return false;
		});
		this.scope.register([], 'ArrowUp', (evt) => {
			evt.preventDefault();
			this.session.move(-1);
			return false;
		});
		this.scope.register(['Ctrl'], 'S', () => {
			this.session.commit();
			return false;
		});
		this.scope.register([], 'Enter', () => {
			this.session.commit();
			return false;
		});
		this.scope.register(['Mod'], 'Enter', () => {
			this.session.commitToSplit();
			return false;
		});
		this.scope.register(['Shift'], 'Enter', () => {
			this.session.revert();
			return false;
		});
		this.scope.register(['Alt'], 'X', () => {
			this.session.closeSelectedTab();
			return false;
		});
	}

	onOpen(): void {
		this.modalEl.addClass('tabber-modal');
		this.containerEl.addClass('tabber-container');
		if (this.plugin.settings.preview) {
			this.containerEl.addClass('tabber-previewing');
		}
		this.listEl = this.contentEl.createDiv({ cls: 'tabber-list' });
		this.inputEl = this.contentEl.createEl('input', {
			type: 'text',
			cls: 'tabber-input',
			placeholder: 'Type to filter tabs…',
		});
		this.inputEl.addEventListener('input', () => {
			this.session.setFilter(this.inputEl.value);
		});
		this.inputEl.focus();
		this.render();
	}

	render(): void {
		if (!this.listEl) {
			return;
		}
		this.listEl.empty();
		const rows = this.session.visibleRows;
		if (rows.length === 0) {
			this.listEl.createDiv({
				cls: 'tabber-empty',
				text: 'No matching tabs',
			});
			return;
		}
		rows.forEach((row, index) => {
			const rowEl = this.listEl.createDiv({ cls: 'tabber-row' });
			const contentEl = rowEl.createDiv({ cls: 'tabber-row-content' });
			const titleEl = contentEl.createDiv({ cls: 'tabber-row-title' });
			const textEl = titleEl.createSpan({ cls: 'tabber-row-title-text' });
			const title = row.leaf.getDisplayText();
			if (row.match) {
				renderMatches(textEl, title, row.match.matches);
			} else {
				textEl.setText(title);
			}
			// Regular notes need no icon; special views (excalidraw, canvas,
			// graph, …) get their type icon after the name.
			const viewType = row.leaf.view.getViewType();
			if (viewType !== 'markdown' && viewType !== 'empty') {
				setIcon(
					titleEl.createSpan({ cls: 'tabber-row-type-icon' }),
					row.leaf.view.getIcon()
				);
			}
			this.renderBreadcrumbs(contentEl, row.leaf.view);
			if (row.leaf.getViewState().pinned) {
				setIcon(rowEl.createSpan({ cls: 'tabber-row-pin' }), 'pin');
			}
			if (index === this.session.selectedIndex) {
				rowEl.addClass('is-selected');
				rowEl.scrollIntoView({ block: 'nearest' });
			}
			rowEl.addEventListener('click', () => {
				this.session.selectAndCommit(index);
			});
		});
	}

	/** Folder and tags rows under the title, switcher-plus style. */
	private renderBreadcrumbs(contentEl: HTMLElement, view: unknown): void {
		const file =
			view instanceof FileView && view.file instanceof TFile
				? view.file
				: null;
		if (!file) {
			return;
		}
		if (file.parent) {
			this.breadcrumb(contentEl, 'folder-open', file.parent.path);
		}
		const cache = this.plugin.app.metadataCache.getFileCache(file);
		const tags = cache ? (getAllTags(cache) ?? []) : [];
		if (tags.length > 0) {
			this.breadcrumb(
				contentEl,
				'tag',
				tags
					.slice(0, 3)
					.map((t) => t.replace(/^#/, ''))
					.join(', ')
			);
		}
	}

	private breadcrumb(parent: HTMLElement, icon: string, text: string): void {
		const rowEl = parent.createDiv({ cls: 'tabber-breadcrumb-row' });
		setIcon(
			rowEl.createSpan({ cls: 'tabber-breadcrumb-icon' }),
			icon
		);
		rowEl.createSpan({ cls: 'tabber-breadcrumb', text });
	}

	onClose(): void {
		this.session.onModalClosed();
	}
}
