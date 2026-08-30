import type { WorkspaceLeaf } from 'obsidian';
import type { OrderingMode } from './settings';

declare module 'obsidian' {
	interface WorkspaceLeaf {
		/** Undocumented: epoch ms when this leaf was last active. */
		activeTime?: number;
	}
}

export function orderLeaves(
	leaves: WorkspaceLeaf[],
	mode: OrderingMode
): WorkspaceLeaf[] {
	if (mode === 'mru') {
		return [...leaves].sort(
			(a, b) => (b.activeTime ?? 0) - (a.activeTime ?? 0)
		);
	}
	// 'layout': keep iterateAllLeaves traversal order, which follows the
	// workspace tree (left-to-right, window by window).
	return [...leaves];
}
