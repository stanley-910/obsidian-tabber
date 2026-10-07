import { Notice, WorkspaceLeaf } from 'obsidian';
import type TabberPlugin from './main';
import { dockOf } from './leaves';
import { landOn } from './sidebar';

interface Hint {
	leaf: WorkspaceLeaf;
	label: string;
	badge: HTMLElement;
}

/**
 * Prefix-free labels, Vimium style: the first characters of the alphabet are
 * single-key labels, the last ones become prefixes for two-key labels. Only as
 * many prefixes are given up as the count needs, so small layouts stay one key
 * per tab. Beyond alphabet² targets the rest go unlabelled.
 */
export function hintLabels(count: number, alphabet: string): string[] {
	const chars = [...new Set(alphabet)];
	const k = chars.length;
	if (count <= k) {
		return chars.slice(0, count);
	}
	const prefixCount = Math.min(k, Math.ceil((count - k) / (k - 1)));
	const labels = chars.slice(0, k - prefixCount);
	for (const prefix of chars.slice(k - prefixCount)) {
		for (const c of chars) {
			labels.push(prefix + c);
		}
	}
	return labels.slice(0, count);
}

/**
 * One jump: badges over every visible tab header, then keystrokes narrow
 * them until a single label matches. Any other key, a click, or losing the
 * window cancels.
 */
export class HintSession {
	private readonly hints: Hint[] = [];
	private typed = '';
	private readonly win = activeWindow;
	private readonly cleanups: (() => void)[] = [];
	private done = false;

	constructor(private plugin: TabberPlugin) {}

	/** False when there was nothing to label; the session is then inert. */
	start(): boolean {
		const targets = visibleTargets(this.plugin);
		if (targets.length === 0) {
			new Notice('No visible tabs.');
			return false;
		}
		const labels = hintLabels(targets.length, this.plugin.hintAlphabet());
		labels.forEach((label, i) => {
			const { leaf, el } = targets[i]!;
			const rect = el.getBoundingClientRect();
			const badge = el.doc.body.createDiv({ cls: 'tabber-hint' });
			badge.style.left = `${rect.left + 2}px`;
			badge.style.top = `${rect.top + rect.height / 2}px`;
			this.hints.push({ leaf, label, badge });
		});
		this.render();

		this.listen(this.win, 'keydown', this.onKeyDown, true);
		this.listen(this.win, 'mousedown', () => this.cancel(), true);
		this.listen(this.win, 'blur', () => this.cancel(), false);
		// Badges are positioned once; any relayout leaves them pointing at
		// the wrong place.
		const ref = this.plugin.app.workspace.on('layout-change', () =>
			this.cancel()
		);
		this.cleanups.push(() => this.plugin.app.workspace.offref(ref));
		return true;
	}

	cancel(): void {
		if (this.done) {
			return;
		}
		this.done = true;
		for (const cleanup of this.cleanups) {
			cleanup();
		}
		for (const hint of this.hints) {
			hint.badge.remove();
		}
		this.plugin.onHintsEnd(this);
	}

	private readonly onKeyDown = (evt: KeyboardEvent): void => {
		// Leave chords alone so the user's next shortcut still works.
		if (evt.ctrlKey || evt.metaKey || evt.altKey) {
			this.cancel();
			return;
		}
		if (['Shift', 'CapsLock'].includes(evt.key)) {
			return;
		}
		evt.preventDefault();
		evt.stopImmediatePropagation();
		if (evt.key === 'Backspace') {
			if (this.typed.length === 0) {
				this.cancel();
			} else {
				this.typed = this.typed.slice(0, -1);
				this.render();
			}
			return;
		}
		if (evt.key.length !== 1) {
			this.cancel();
			return;
		}
		this.typed += evt.key.toLowerCase();
		const matching = this.hints.filter((h) =>
			h.label.startsWith(this.typed)
		);
		const exact = matching.find((h) => h.label === this.typed);
		if (exact) {
			this.cancel();
			void landOn(this.plugin.app, exact.leaf, this.plugin.memory);
		} else if (matching.length === 0) {
			this.cancel();
		} else {
			this.render();
		}
	};

	private render(): void {
		for (const hint of this.hints) {
			const { badge, label } = hint;
			const live = label.startsWith(this.typed);
			badge.toggleClass('is-hidden', !live);
			badge.empty();
			if (live) {
				badge.createSpan({
					cls: 'tabber-hint-typed',
					text: label.slice(0, this.typed.length),
				});
				badge.appendText(label.slice(this.typed.length));
			}
		}
	}

	private listen<K extends keyof WindowEventMap>(
		target: Window,
		type: K,
		handler: (evt: WindowEventMap[K]) => void,
		capture: boolean
	): void {
		target.addEventListener(type, handler, { capture });
		this.cleanups.push(() =>
			target.removeEventListener(type, handler, { capture })
		);
	}
}

/**
 * Leaves whose tab header is on screen, in label-priority order: main-window
 * tabs, the right sidebar, popouts, and last the left sidebar, which is the
 * first to fall back to two-key labels.
 * Within a group, top-to-bottom then left-to-right, so a stable layout keeps
 * stable labels.
 */
function visibleTargets(
	plugin: TabberPlugin
): { leaf: WorkspaceLeaf; el: HTMLElement }[] {
	const app = plugin.app;
	const found: {
		leaf: WorkspaceLeaf;
		el: HTMLElement;
		group: number;
		rect: DOMRect;
	}[] = [];
	app.workspace.iterateAllLeaves((leaf) => {
		const el = tabHeaderEl(leaf);
		if (!el || !isOnScreen(el)) {
			return;
		}
		const dock = dockOf(app, leaf);
		const group =
			dock === 'right' ? 1 : dock === 'left' ? 3 : el.win === window ? 0 : 2;
		found.push({ leaf, el, group, rect: el.getBoundingClientRect() });
	});
	found.sort(
		(a, b) =>
			a.group - b.group ||
			a.rect.top - b.rect.top ||
			a.rect.left - b.rect.left
	);
	return found.map(({ leaf, el }) => ({ leaf, el }));
}

/** Not in the public API, but present on every tabbed leaf since 0.16. */
function tabHeaderEl(leaf: WorkspaceLeaf): HTMLElement | null {
	const el = (leaf as unknown as { tabHeaderEl?: unknown }).tabHeaderEl;
	return el instanceof Object && 'getBoundingClientRect' in el
		? (el as HTMLElement)
		: null;
}

/**
 * Collapsed sidebars and tabs scrolled out of an overflowing tab bar still
 * have header elements; only label the ones the user can actually see.
 */
function isOnScreen(el: HTMLElement): boolean {
	const rect = el.getBoundingClientRect();
	if (rect.width === 0 || rect.height === 0) {
		return false;
	}
	const bar = el.closest('.workspace-tab-header-container-inner') ?? el;
	const clip = bar.getBoundingClientRect();
	return (
		rect.right > clip.left + 1 &&
		rect.left < clip.right - 1 &&
		rect.bottom > clip.top &&
		rect.top < clip.bottom
	);
}
