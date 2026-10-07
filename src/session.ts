import {
	FileView,
	prepareFuzzySearch,
	SearchResult,
	WorkspaceLeaf,
} from 'obsidian';
import type TabberPlugin from './main';
import { SwitcherModal } from './modal';
import { orderLeaves } from './ordering';
import { dockOf, focusedLeaf } from './leaves';
import { landOn } from './sidebar';

export interface SwitcherRow {
	leaf: WorkspaceLeaf;
	match: SearchResult | null;
}

type Outcome = 'pending' | 'commit' | 'split' | 'revert';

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
	private originalLeaf: WorkspaceLeaf | null;
	private rows: SwitcherRow[];
	private selectionIndex = 0;
	private sticky = false;
	private stickyTimer: number | null = null;
	private outcome: Outcome = 'pending';
	private holdModifiers: ReadonlySet<string> = new Set();
	/** Created in start(); a non-viable session never builds a modal. */
	private modal!: SwitcherModal;

	constructor(private plugin: TabberPlugin) {
		this.leaves = dedupeLeaves(
			orderLeaves(this.collectLeaves(), plugin.settings.ordering)
		);
		this.rows = this.leaves.map((leaf) => ({ leaf, match: null }));
		this.originalLeaf = focusedLeaf(plugin.app);
	}

	/** There is a tab other than the one focus is in. */
	get viable(): boolean {
		return this.leaves.some((leaf) => leaf !== this.originalLeaf);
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
		this.modal = new SwitcherModal(this.plugin, this);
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
		// Step off the origin. An origin outside the list (a sidebar, a
		// skipped pinned tab) sits just before the first row, so forward
		// lands on the most recent tab instead of skipping it.
		const origin = this.originalLeaf
			? this.leaves.indexOf(this.originalLeaf)
			: -1;
		this.selectionIndex = origin >= 0 ? origin : direction === 1 ? -1 : 0;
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

	/** Open the selected tab's view in a new split right of the origin. */
	commitToSplit(): void {
		if (this.outcome !== 'pending' || !this.selectedLeaf()) {
			return;
		}
		this.outcome = 'split';
		this.modal.close();
	}

	/** Close the selected tab and stay in the switcher. */
	closeSelectedTab(): void {
		const row = this.rows[this.selectionIndex];
		if (!row) {
			return;
		}
		// Managing tabs is deliberate engagement; never quick-commit out of it.
		this.sticky = true;
		const leaf = row.leaf;
		if (leaf === this.originalLeaf) {
			this.originalLeaf = null;
		}
		leaf.detach();
		const leafIndex = this.leaves.indexOf(leaf);
		if (leafIndex >= 0) {
			this.leaves.splice(leafIndex, 1);
		}
		this.rows.splice(this.selectionIndex, 1);
		if (this.leaves.length === 0) {
			this.revert();
			return;
		}
		if (this.selectionIndex >= this.rows.length) {
			this.selectionIndex = Math.max(0, this.rows.length - 1);
		}
		this.afterSelectionChange();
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
		const workspace = this.plugin.app.workspace;
		let target: WorkspaceLeaf | null;
		if (this.outcome === 'commit') {
			target = this.selectedLeaf() ?? this.originalLeaf;
		} else if (this.outcome === 'split') {
			const source = this.selectedLeaf();
			if (source) {
				const anchor = this.originalLeaf ?? source;
				const newLeaf = workspace.createLeafBySplit(
					anchor,
					'vertical'
				);
				void newLeaf.setViewState(source.getViewState());
				target = newLeaf;
			} else {
				target = this.originalLeaf;
			}
		} else {
			// Revert. If the origin tab was closed with Alt+X, land on the
			// current selection rather than leaving focus nowhere.
			target = this.originalLeaf ?? this.selectedLeaf();
		}
		// Defer past Modal's own close cleanup, which restores focus to the
		// element focused before the modal opened and would otherwise put
		// the cursor back in the origin pane (the "selection didn't move"
		// bug when committing to a leaf in another split).
		window.setTimeout(() => {
			if (target) {
				void landOn(this.plugin.app, target, this.plugin.memory);
			}
		}, 0);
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
		const app = this.plugin.app;
		const settings = this.plugin.settings;
		const collected: WorkspaceLeaf[] = [];
		app.workspace.iterateAllLeaves((leaf) => {
			if (dockOf(app, leaf) && !settings.includeSidebars) {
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

/**
 * A file open in several tabs is listed once. Runs after ordering, so the
 * first duplicate wins — under MRU that is the most recently used tab.
 * Non-file views (graph, canvas panes, etc.) are never deduped.
 */
function dedupeLeaves(leaves: WorkspaceLeaf[]): WorkspaceLeaf[] {
	const seen = new Set<string>();
	return leaves.filter((leaf) => {
		const file = leaf.view instanceof FileView ? leaf.view.file : null;
		if (!file) {
			return true;
		}
		if (seen.has(file.path)) {
			return false;
		}
		seen.add(file.path);
		return true;
	});
}
