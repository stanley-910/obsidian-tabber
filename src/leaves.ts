import { App, ItemView, WorkspaceLeaf, WorkspaceSidedock } from 'obsidian';

export type Side = 'left' | 'right';

export const SIDES: readonly Side[] = ['left', 'right'];

// Obsidian puts these classes on the root element of each side dock.
const SIDE_SELECTOR: Record<Side, string> = {
	left: '.mod-left-split',
	right: '.mod-right-split',
};

export const ANY_SIDE_SELECTOR = '.mod-left-split, .mod-right-split';

export function dockFor(app: App, side: Side): WorkspaceSidedock {
	return side === 'left'
		? app.workspace.leftSplit
		: app.workspace.rightSplit;
}

/**
 * Which dock the keyboard is in, read from the focused element rather than
 * workspace.activeLeaf: activeLeaf reports the most recently *activated* leaf,
 * which keeps pointing at a sidebar long after the cursor went back to the
 * editor. The focused element is where the keystrokes actually land.
 *
 * activeDocument is the document of whichever window has focus, so a popped-out
 * note answers null instead of a stale main-window sidebar. Modals and popovers
 * render outside both docks, so they answer null too.
 */
export function sideOfFocus(app: App): Side | null {
	const active = activeDocument.activeElement;
	if (!active) {
		return null;
	}
	for (const side of SIDES) {
		if (
			!dockFor(app, side).collapsed &&
			active.closest(SIDE_SELECTOR[side])
		) {
			return side;
		}
	}
	return null;
}

/** The dock's leaves in workspace-tree order, which is its tab order. */
export function dockLeaves(app: App, side: Side): WorkspaceLeaf[] {
	const dock = dockFor(app, side);
	const leaves: WorkspaceLeaf[] = [];
	app.workspace.iterateAllLeaves((leaf) => {
		if (leaf.getRoot() === dock) {
			leaves.push(leaf);
		}
	});
	return leaves;
}

/** The leaf whose view holds `el`, or null if it sits outside every view. */
export function leafContaining(app: App, el: Node): WorkspaceLeaf | null {
	let found: WorkspaceLeaf | null = null;
	app.workspace.iterateAllLeaves((leaf) => {
		if (!found && leaf.view.containerEl.contains(el)) {
			found = leaf;
		}
	});
	return found;
}

/** The dock a leaf lives in, or null for the main area and popouts. */
export function dockOf(app: App, leaf: WorkspaceLeaf): Side | null {
	const root = leaf.getRoot();
	return SIDES.find((side) => dockFor(app, side) === root) ?? null;
}

/**
 * The leaf holding keyboard focus, falling back to the active leaf when focus
 * sits outside every view (a modal, the body). Same reasoning as sideOfFocus:
 * activeLeaf alone can be stale.
 */
export function focusedLeaf(app: App): WorkspaceLeaf | null {
	const active = activeDocument.activeElement;
	return (
		(active ? leafContaining(app, active) : null) ??
		app.workspace.getActiveViewOfType(ItemView)?.leaf ??
		null
	);
}
