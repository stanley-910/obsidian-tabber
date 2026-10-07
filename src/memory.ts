import { App, WorkspaceLeaf } from 'obsidian';
import { ANY_SIDE_SELECTOR, leafContaining } from './leaves';

const TEXT_ENTRY_SELECTOR = 'input, textarea, [contenteditable="true"]';

interface Remembered {
	ref: WeakRef<HTMLElement>;
	/** The remembered element was a search box / text field. */
	textEntry: boolean;
}

// instanceOf, not instanceof: a popped-out window has its own copy of every
// DOM class, so the plain check fails for elements that live outside the main
// window. Obsidian's Node.instanceOf compares across windows.
function isTextEntry(el: Element): boolean {
	return (
		el.instanceOf(HTMLInputElement) ||
		el.instanceOf(HTMLTextAreaElement) ||
		(el.instanceOf(HTMLElement) && el.isContentEditable)
	);
}

/**
 * Records, per sidebar leaf, the last element that actually held focus there.
 *
 * Sidebar views are two places, not one: a search box at the top and a list of
 * rows below it, each with its own keybinds. Jumping back into the view has to
 * land where you left, otherwise the search box swallows the row shortcuts.
 *
 * A WeakMap keyed on the leaf and a WeakRef to the element mean closing a pane
 * or re-rendering a view drops the record on its own.
 */
export class FocusMemory {
	private readonly seen = new WeakMap<WorkspaceLeaf, Remembered>();

	constructor(private readonly app: App) {}

	/** Wire to a capturing `focusin` on the window. */
	readonly onFocusIn = (evt: FocusEvent): void => {
		const target = evt.targetNode;
		if (!target || !target.instanceOf(HTMLElement)) {
			return;
		}
		// Cheap bail: the overwhelmingly common case is focus in the editor.
		if (!target.closest(ANY_SIDE_SELECTOR)) {
			return;
		}
		const leaf = leafContaining(this.app, target);
		if (leaf) {
			this.seen.set(leaf, {
				ref: new WeakRef(target),
				textEntry: isTextEntry(target),
			});
		}
	};

	/** Returns false if there is nothing usable to restore. */
	restore(leaf: WorkspaceLeaf): boolean {
		const record = this.seen.get(leaf);
		if (!record) {
			return false;
		}
		const container = leaf.view.containerEl;
		const el = record.ref.deref();
		if (el?.isConnected && container.contains(el)) {
			el.focus();
			return true;
		}
		// The element is gone — a re-render replaced it. Only text entry is
		// safe to re-find by shape; a row's identity is not recoverable, so
		// those fall back to the caller's default of avoiding text fields.
		if (record.textEntry) {
			const input =
				container.querySelector<HTMLElement>(TEXT_ENTRY_SELECTOR);
			if (input) {
				input.focus();
				return true;
			}
		}
		this.seen.delete(leaf);
		return false;
	}
}
