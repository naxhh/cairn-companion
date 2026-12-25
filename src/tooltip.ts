import type { CairnType } from "./types";
import { TYPE_ICONS } from "./types";
import type CairnPlugin from "./main";
import { EntryPreviewModal } from "./modals";
import { fieldDefsFor } from "./fields";
import { asString, noteBody } from "./utils";

// Automatic mentions in text: the link and its hover preview

function positionTooltip(tooltipEl: HTMLElement, anchor: HTMLElement) {
	const rect = anchor.getBoundingClientRect();
	const ttRect = tooltipEl.getBoundingClientRect();
	let top = rect.bottom + 6;
	let left = rect.left;
	if (left + ttRect.width > window.innerWidth - 8) left = window.innerWidth - ttRect.width - 8;
	if (top + ttRect.height > window.innerHeight - 8) top = rect.top - ttRect.height - 6;
	tooltipEl.style.top = `${Math.max(8, top)}px`;
	tooltipEl.style.left = `${Math.max(8, left)}px`;
}

async function renderTooltipContent(plugin: CairnPlugin, container: HTMLElement, type: CairnType, name: string) {
	const s = plugin.strings();
	container.empty();
	container.addClass("cairn-tooltip-inner");
	const entry = plugin.index.find(type, name);

	const header = container.createDiv({ cls: "cairn-tooltip-header" });
	header.createSpan({ text: TYPE_ICONS[type] + " " });
	header.createEl("strong", { text: name });
	header.createSpan({ text: s.types[type], cls: "cairn-type-badge" });

	if (!entry) {
		container.createDiv({ text: s.tooltip.notFound, cls: "cairn-missing" });
		return;
	}

	const table = container.createEl("table", { cls: "cairn-stats" });
	let shown = 0;
	for (const f of fieldDefsFor(s)[type]) {
		if (shown >= 6) break;
		const v = entry.frontmatter[f.key];
		if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
		const row = table.createEl("tr");
		row.createEl("th", { text: f.label });
		row.createEl("td", { text: f.format ? f.format(v) : asString(v) });
		shown++;
	}
	if (table.childElementCount === 0) table.remove();

	let desc = "";
	if (entry.file) {
		try {
			desc = noteBody(await plugin.app.vault.cachedRead(entry.file));
		} catch {
			/* ignore */
		}
	} else {
		desc = entry.description.trim();
	}
	if (desc) {
		const plain = desc.replace(/^- /gm, "").replace(/\n+/g, " ").trim();
		const excerpt = plain.length > 220 ? plain.slice(0, 217) + "…" : plain;
		container.createDiv({ text: excerpt, cls: "cairn-tooltip-desc" });
	}
	container.createDiv({
		text: entry.file ? s.tooltip.clickToOpen : s.tooltip.clickToPreview,
		cls: "cairn-tooltip-hint",
	});
}

export function createAutoLinkSpan(plugin: CairnPlugin, text: string, type: CairnType, canonicalName: string): HTMLElement {
	const span = createSpan({
		cls: "cairn-autolink",
		text,
		attr: { "data-cairn-type": type, "data-cairn-name": canonicalName },
	});

	let tooltipEl: HTMLElement | null = null;
	let showTimer: number | null = null;
	let hideTimer: number | null = null;
	let watchTimer: number | null = null;

	const clearTimers = () => {
		if (showTimer !== null) {
			window.clearTimeout(showTimer);
			showTimer = null;
		}
		if (hideTimer !== null) {
			window.clearTimeout(hideTimer);
			hideTimer = null;
		}
	};
	const removeTooltip = () => {
		if (watchTimer !== null) window.clearInterval(watchTimer);
		watchTimer = null;
		tooltipEl?.remove();
		tooltipEl = null;
	};
	// There is no "mouseleave" when the note is redrawn under the mouse.
	const isGone = () => !span.isConnected || plugin.unloaded;

	span.addEventListener("mouseenter", () => {
		clearTimers();
		showTimer = window.setTimeout(() => {
			void (async () => {
				removeTooltip();
				if (isGone()) return;
				const el = (tooltipEl = document.body.createDiv({ cls: "cairn-tooltip" }));
				watchTimer = window.setInterval(() => {
					if (isGone()) removeTooltip();
				}, 200);
				await renderTooltipContent(plugin, el, type, canonicalName);
				if (el.isConnected) positionTooltip(el, span);
			})();
		}, 250);
	});
	span.addEventListener("mouseleave", () => {
		clearTimers();
		hideTimer = window.setTimeout(removeTooltip, 150);
	});
	span.addEventListener("click", (ev: MouseEvent) => {
		ev.preventDefault();
		clearTimers();
		removeTooltip();
		const entry = plugin.index.find(type, canonicalName);
		if (entry?.file) {
			void plugin.app.workspace.getLeaf(ev.ctrlKey || ev.metaKey).openFile(entry.file);
		} else {
			new EntryPreviewModal(plugin.app, plugin, type, canonicalName).open();
		}
	});

	return span;
}
