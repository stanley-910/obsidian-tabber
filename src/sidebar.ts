import { App, WorkspaceLeaf } from 'obsidian';
import {
	Side,
	dockFor,
	dockLeaves,
	dockOf,
	leafContaining,
	sideOfFocus,
} from './leaves';
import { FocusMemory } from './memory';

/**
 * Focus in that sidebar → back to the editor. Otherwise open the sidebar if
 * collapsed and focus it. Never collapses; Obsidian's own toggle does that.
 */
export async function toggleSidebarFocus(
	app: App,
	side: Side,
	memory: FocusMemory
): Promise<void> {
	if (sideOfFocus(app) === side) {
		focusEditor(app);
	} else {
		await focusSidebar(app, side, memory);
	}
}

/**
 * Give a leaf keyboard focus. Sidebar leaves go through enterLeaf so they
 * reveal and land on the remembered element; editors keep their own cursor.
 */
export async function landOn(
	app: App,
	leaf: WorkspaceLeaf,
	memory: FocusMemory
): Promise<void> {
	if (dockOf(app, leaf)) {
		await enterLeaf(app, leaf, memory);
	} else {
		app.workspace.setActiveLeaf(leaf, { focus: true });
	}
}

/** Open the dock if it is collapsed, then put keyboard focus in it. */
async function focusSidebar(
	app: App,
	side: Side,
	memory: FocusMemory
): Promise<void> {
	const dock = dockFor(app, side);
	if (dock.collapsed) {
		dock.expand();
	}
	const leaf = sidebarLeaf(app, side);
	if (leaf) {
		await enterLeaf(app, leaf, memory);
	}
}

function focusEditor(app: App): void {
	// No argument means the root split, i.e. the main editor area.
	const leaf = app.workspace.getMostRecentLeaf();
	if (!leaf) {
		return;
	}
	app.workspace.setActiveLeaf(leaf, { focus: true });
}

/**
 * The pane `step` places along from the one the keyboard is in, or null when
 * the dock has nothing to cycle to. Answering null rather than doing nothing
 * lets the caller leave the keystroke alone, so Tab keeps its native meaning
 * in a single-pane sidebar.
 */
export function nextPane(
	app: App,
	side: Side,
	step: 1 | -1
): WorkspaceLeaf | null {
	const leaves = dockLeaves(app, side);
	if (leaves.length < 2) {
		return null;
	}
	const current = currentLeaf(app, side);
	const from = current ? leaves.indexOf(current) : 0;
	return leaves[(from + step + leaves.length) % leaves.length] ?? null;
}

/** Show the leaf, make it active, and land the cursor where it was last left. */
export async function enterLeaf(
	app: App,
	leaf: WorkspaceLeaf,
	memory: FocusMemory
): Promise<void> {
	await app.workspace.revealLeaf(leaf);
	app.workspace.setActiveLeaf(leaf, { focus: true });
	if (!memory.restore(leaf)) {
		nudgeFocus(leaf);
	}
}

function currentLeaf(app: App, side: Side): WorkspaceLeaf | null {
	const active = activeDocument.activeElement;
	const held = active ? leafContaining(app, active) : null;
	return held ?? app.workspace.getMostRecentLeaf(dockFor(app, side));
}

function sidebarLeaf(app: App, side: Side): WorkspaceLeaf | null {
	// getLeftLeaf/getRightLeaf would happily create an empty tab; the most
	// recent leaf, falling back to the first, keeps this a pure lookup.
	return (
		app.workspace.getMostRecentLeaf(dockFor(app, side)) ??
		dockLeaves(app, side)[0] ??
		null
	);
}

/**
 * First visit to a view, with nothing remembered. setActiveLeaf marks the leaf
 * active but several views never take browser focus from it, so push focus in
 * ourselves — deliberately skipping text fields. Landing in a view's search box
 * eats the single-key shortcuts on its rows, which is the reason to come here.
 */
function nudgeFocus(leaf: WorkspaceLeaf): void {
	const container = leaf.view.containerEl;
	if (container.contains(activeDocument.activeElement)) {
		return;
	}
	const focusable = container.querySelector<HTMLElement>(
		'[tabindex]:not([tabindex="-1"]):not(input):not(textarea):not([contenteditable="true"])'
	);
	if (focusable) {
		focusable.focus();
		return;
	}
	// Nothing in the view claims focus on its own. A container that can hold
	// focus without entering the tab order is enough for Escape and for views
	// that listen on their own subtree.
	if (!container.hasAttribute('tabindex')) {
		container.setAttribute('tabindex', '-1');
	}
	container.focus();
}
