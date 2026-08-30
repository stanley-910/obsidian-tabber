import { Modal, renderMatches, setIcon } from 'obsidian';
import type TabStackPlugin from './main';
import type { SwitchSession } from './session';

export class SwitcherModal extends Modal {
	private inputEl!: HTMLInputElement;
	private listEl!: HTMLElement;

	constructor(
		private plugin: TabStackPlugin,
		private session: SwitchSession
	) {
		super(plugin.app);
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
		this.scope.register(['Ctrl'], 'S', () => {
			this.session.commit();
			return false;
		});
		this.scope.register([], 'Enter', () => {
			this.session.commit();
			return false;
		});
		this.scope.register(['Shift'], 'Enter', () => {
			this.session.revert();
			return false;
		});
	}

	onOpen(): void {
		this.modalEl.addClass('tabstack-modal');
		if (this.plugin.settings.preview) {
			this.containerEl.addClass('tabstack-previewing');
			this.modalEl.style.setProperty(
				'--tabstack-preview-opacity',
				String(this.plugin.settings.previewDim / 100)
			);
		}
		this.inputEl = this.contentEl.createEl('input', {
			type: 'text',
			cls: 'tabstack-input',
			placeholder: 'Type to filter tabs…',
		});
		this.inputEl.addEventListener('input', () => {
			this.session.setFilter(this.inputEl.value);
		});
		this.listEl = this.contentEl.createDiv({ cls: 'tabstack-list' });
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
				cls: 'tabstack-empty',
				text: 'No matching tabs',
			});
			return;
		}
		rows.forEach((row, index) => {
			const rowEl = this.listEl.createDiv({ cls: 'tabstack-row' });
			const iconEl = rowEl.createSpan({ cls: 'tabstack-row-icon' });
			setIcon(iconEl, row.leaf.view.getIcon());
			const titleEl = rowEl.createSpan({ cls: 'tabstack-row-title' });
			const title = row.leaf.getDisplayText();
			if (row.match) {
				renderMatches(titleEl, title, row.match.matches);
			} else {
				titleEl.setText(title);
			}
			if (row.leaf.getViewState().pinned) {
				setIcon(rowEl.createSpan({ cls: 'tabstack-row-pin' }), 'pin');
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

	onClose(): void {
		this.session.onModalClosed();
	}
}
