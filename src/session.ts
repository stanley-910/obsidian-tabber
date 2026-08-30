import {
	ItemView,
	prepareFuzzySearch,
	SearchResult,
	WorkspaceLeaf,
} from 'obsidian';
import type TabStackPlugin from './main';
import { SwitcherModal } from './modal';
import { orderLeaves } from './ordering';

export interface SwitcherRow {
	leaf: WorkspaceLeaf;
	match: SearchResult | null;
}

type Outcome = 'pending' | 'commit' | 'revert';

/**
 * One switching interaction, from modal open to commit/revert. Owns all
 * state; the modal is a dumb view over it.
 *
 * The leaf list is snapshotted once at construction: previewing tabs
 * mutates their activeTime, so re-deriving MRU order mid-session would
 * reshuffle the list under the user's cursor.
 */
export class SwitchSession {
	private readonly leaves: WorkspaceLeaf[];
	private readonly originalLeaf: WorkspaceLeaf | null;
	private rows: SwitcherRow[];
	private selectionIndex = 0;
	private sticky = false;
	private stickyTimer: number | null = null;
	private outcome: Outcome = 'pending';
	private holdModifiers: ReadonlySet<string> = new Set();
	private readonly modal: SwitcherModal;

	constructor(private plugin: TabStackPlugin) {
		this.leaves = orderLeaves(
			this.collectLeaves(),
			plugin.settings.ordering
		);
		this.rows = this.leaves.map((leaf) => ({ leaf, match: null }));
		this.originalLeaf =
			plugin.app.workspace.getActiveViewOfType(ItemView)?.leaf ?? null;
		this.modal = new SwitcherModal(plugin, this);
	}

	get viable(): boolean {
		return this.leaves.length >= 2;
	}

	get visibleRows(): readonly SwitcherRow[] {
		return this.rows;
	}

	get selectedIndex(): number {
		return this.selectionIndex;
	}

	/**
	 * @param heldModifiers modifier keys physically held when the trigger
	 * command fired; releasing them all is the quick-switch commit gesture.
	 * Empty (e.g. command palette) means there is nothing to release, so the
	 * modal starts sticky. Otherwise stickiness is purely time-based:
	 * holding past the configured delay makes the modal stick.
	 */
	start(direction: 1 | -1, heldModifiers: ReadonlySet<string>): void {
		this.holdModifiers = new Set(heldModifiers);
		if (this.holdModifiers.size === 0) {
			this.sticky = true;
		} else {
			this.stickyTimer = window.setTimeout(() => {
				if (this.outcome === 'pending') {
					this.sticky = true;
				}
			}, this.plugin.settings.stickyHoldMs);
		}
		if (this.originalLeaf) {
			const index = this.leaves.indexOf(this.originalLeaf);
			if (index >= 0) {
				this.selectionIndex = index;
			}
		}
		this.modal.open();
		this.move(direction);
	}

	move(delta: 1 | -1): void {
		if (this.rows.length === 0) {
			return;
		}
		this.selectionIndex =
			(this.selectionIndex + delta + this.rows.length) % this.rows.length;
		this.afterSelectionChange();
	}

	setFilter(query: string): void {
		if (query.length > 0) {
			this.sticky = true;
		}
		if (query.length === 0) {
			this.rows = this.leaves.map((leaf) => ({ leaf, match: null }));
		} else {
			const fuzzy = prepareFuzzySearch(query);
			this.rows = [];
			for (const leaf of this.leaves) {
				const match = fuzzy(leaf.getDisplayText());
				if (match) {
					this.rows.push({ leaf, match });
				}
			}
		}
		this.selectionIndex = 0;
		this.afterSelectionChange();
	}

	selectAndCommit(index: number): void {
		this.selectionIndex = index;
		this.afterSelectionChange();
		this.commit();
	}

	/** Called by the plugin whenever any hold-modifier key goes up. */
	onModifierReleased(currentlyHeld: ReadonlySet<string>): void {
		if (this.sticky || this.outcome !== 'pending') {
			return;
		}
		for (const modifier of this.holdModifiers) {
			if (currentlyHeld.has(modifier)) {
				return;
			}
		}
		// Released before the sticky delay: commit the current selection.
		this.commit();
	}

	commit(): void {
		if (this.outcome !== 'pending') {
			return;
		}
		this.outcome = 'commit';
		this.modal.close();
	}

	revert(): void {
		if (this.outcome !== 'pending') {
			return;
		}
		this.outcome = 'revert';
		this.modal.close();
	}

	/**
	 * Single exit point, driven by Modal.onClose so that Esc and
	 * click-outside (which bypass commit/revert) land here too — an
	 * unresolved close counts as revert.
	 */
	onModalClosed(): void {
		if (this.stickyTimer !== null) {
			window.clearTimeout(this.stickyTimer);
		}
		const target =
			this.outcome === 'commit'
				? (this.selectedLeaf() ?? this.originalLeaf)
				: this.originalLeaf;
		if (target) {
			this.plugin.app.workspace.setActiveLeaf(target, { focus: true });
		}
		this.plugin.onSessionEnd(this);
	}

	private selectedLeaf(): WorkspaceLeaf | null {
		return this.rows[this.selectionIndex]?.leaf ?? null;
	}

	private afterSelectionChange(): void {
		const selected = this.selectedLeaf();
		if (selected && this.plugin.settings.preview) {
			this.plugin.app.workspace.setActiveLeaf(selected, { focus: false });
		}
		this.modal.render();
	}

	private collectLeaves(): WorkspaceLeaf[] {
		const workspace = this.plugin.app.workspace;
		const settings = this.plugin.settings;
		const collected: WorkspaceLeaf[] = [];
		workspace.iterateAllLeaves((leaf) => {
			const root = leaf.getRoot();
			const inSidebar =
				root === workspace.leftSplit || root === workspace.rightSplit;
			if (inSidebar && !settings.includeSidebars) {
				return;
			}
			if (
				settings.sameWindowOnly &&
				leaf.view.containerEl.win !== activeWindow
			) {
				return;
			}
			if (settings.skipPinned && leaf.getViewState().pinned) {
				return;
			}
			collected.push(leaf);
		});
		return collected;
	}
}
