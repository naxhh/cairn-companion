import { App, Component, MarkdownRenderChild, MarkdownRenderer, TFile } from "obsidian";
import type { CairnType } from "./types";
import { TYPE_ICONS } from "./types";
import { asString, noteBody } from "./utils";
import type CairnPlugin from "./main";
import { FieldDef, fieldDefsFor, fieldText, isEmptyValue } from "./fields";
import { renderBackgroundTables } from "./background";
import { appendTextWithDiceButton } from "./dice-buttons";
import { readItems } from "./items";
import { renderCharacterSheet, renderCharacterSmallCard } from "./sheet";

function renderFieldCell(td: HTMLElement, plugin: CairnPlugin, rollOutput: HTMLElement, f: FieldDef, v: unknown) {
	const showAdvantage = f.key === "attacks" || f.key === "damage";
	const text = fieldText(f, v);
	if (Array.isArray(text) && f.bullets) {
		const ul = td.createEl("ul", { cls: "cairn-field-list" });
		for (const line of text) appendTextWithDiceButton(ul.createEl("li"), plugin, rollOutput, line, showAdvantage);
		return;
	}
	appendTextWithDiceButton(td, plugin, rollOutput, Array.isArray(text) ? text.join(", ") : text, showAdvantage);
}

/** A card on screen. Redraws itself when the entry it shows changes in the index. */
export class CairnCard extends MarkdownRenderChild {
	// Reused on every redraw, so a visible roll result is kept.
	rollOutput = createDiv({ cls: "cairn-roll-output" });
	// The character sheet's own copy of the frontmatter, updated as the user edits.
	sheetFm: Record<string, unknown> | null = null;
	private shown = { fm: "", rest: "" };
	private redrawPending = false;
	private content: Component | null = null;

	constructor(
		private plugin: CairnPlugin,
		containerEl: HTMLElement,
		private type: CairnType,
		private name: string,
		private overrides: Record<string, unknown>
	) {
		super(containerEl);
	}

	onload() {
		this.plugin.cards.add(this);
		this.register(() => this.plugin.cards.delete(this));
		// Wait a bit: a click on a button of the sheet has to reach it first.
		this.registerDomEvent(this.containerEl, "focusout", () => {
			window.setTimeout(() => {
				if (this.redrawPending) this.refresh();
			}, 500);
		});
		this.draw();
	}

	/** Redraws the card if what it shows is outdated and the user isn't typing in it. */
	refresh() {
		if (!this.plugin.cards.has(this)) return;
		const now = this.currentData();
		// If the sheet already shows the new values, the change was its own.
		const shownFm = this.sheetFm ? JSON.stringify(this.sheetFm) : this.shown.fm;
		this.redrawPending = now.fm !== shownFm || now.rest !== this.shown.rest;
		if (this.redrawPending && !this.isTyping()) this.draw();
	}

	private draw() {
		if (this.content) this.removeChild(this.content);
		this.content = this.addChild(new Component());
		this.redrawPending = false;
		this.sheetFm = null;
		this.shown = this.currentData();
		void renderEntryCard(this.plugin, this.containerEl, this.type, this.name, this.overrides, this, this.content);
	}

	private isTyping(): boolean {
		const focused = this.containerEl.ownerDocument.activeElement;
		if (focused?.matches("input:not([type=checkbox]), textarea") && this.containerEl.contains(focused)) return true;
		// Damage typed but not applied yet.
		return !!this.containerEl.querySelector<HTMLInputElement>(".cairn-dmg-row input")?.value;
	}

	private currentData() {
		const { index, app, settings } = this.plugin;
		const entry = index.find(this.type, this.name);
		let fm = entry?.frontmatter ?? {};
		let items: unknown[] = [];
		if (this.type === "character") {
			if (entry?.file) fm = app.metadataCache.getFileCache(entry.file)?.frontmatter ?? fm;
			// What the sheet shows of each item comes from its catalog entry.
			const { objectLookup } = this.plugin;
			items = [fm.inventory, fm.insignificant].flatMap((l) => readItems(l, objectLookup).map((i) => objectLookup(i.name)));
		}
		// The sheet doesn't show the note's body, only the other cards do.
		const mtime = this.type === "character" ? 0 : entry?.file?.stat.mtime;
		const rest = JSON.stringify([settings.language, entry?.source, entry?.file?.path, mtime, entry?.description, items]);
		return { fm: JSON.stringify(fm), rest };
	}
}

async function renderEntryCard(
	plugin: CairnPlugin,
	container: HTMLElement,
	type: CairnType,
	name: string,
	overrides: Record<string, unknown>,
	card: CairnCard,
	content: Component
) {
	const s = plugin.strings();
	container.empty();
	container.addClass("cairn-card", `cairn-${type}`);

	if (!name) {
		container.createDiv({ text: s.card.missingName(type), cls: "cairn-error" });
		return;
	}

	const entry = plugin.index.find(type, name);

	const header = container.createDiv({ cls: "cairn-card-header" });
	header.createSpan({ text: TYPE_ICONS[type], cls: "cairn-icon" });
	const titleEl = header.createEl(entry && entry.file ? "a" : "span", { text: plugin.index.displayName(type, name), cls: "cairn-title" });
	if (type === "character" && entry) {
		const freshBgFm =
			(entry.file ? plugin.app.metadataCache.getFileCache(entry.file)?.frontmatter : undefined) ??
			entry.frontmatter;
		const background = (freshBgFm as Record<string, unknown>)["background"];
		if (typeof background === "string" && background) {
			header.createEl("em", { text: plugin.index.displayName("background", background), cls: "cairn-character-background" });
		}
	}
	if (entry && entry.source === "builtin") {
		header.createSpan({ text: s.card.builtinBadge, cls: "cairn-source-badge" });
	}
	header.createSpan({ text: s.types[type], cls: "cairn-type-badge" });

	if (!entry) {
		container.createDiv({
			cls: "cairn-missing",
			text: s.card.notFound(name, s.types[type]),
		});
		const btn = container.createEl("button", { text: s.card.createNoteBtn, cls: "cairn-create-btn" });
		btn.onclick = async () => {
			const file = await plugin.createEntryNote(type, name);
			if (file) {
				plugin.reindex();
				await plugin.app.workspace.getLeaf(false).openFile(file);
			}
		};
		return;
	}

	if (entry.file) {
		titleEl.onclick = (evt: MouseEvent) => {
			evt.preventDefault();
			if (entry.file instanceof TFile) {
				void plugin.app.workspace.getLeaf(evt.ctrlKey || evt.metaKey).openFile(entry.file);
			}
		};
	}

	if (entry.source === "builtin") {
		const copyBtn = container.createEl("button", {
			text: s.card.createCopyBtn,
			cls: "cairn-create-btn",
		});
		copyBtn.onclick = async () => {
			const file = await plugin.materializeBuiltin(entry);
			if (file) {
				plugin.reindex();
				await plugin.app.workspace.getLeaf(false).openFile(file);
			}
		};
	}

	const rollOutput = container.appendChild(card.rollOutput);

	if (type === "character") {
		const freshFm =
			(entry.file ? plugin.app.metadataCache.getFileCache(entry.file)?.frontmatter : undefined) ??
			entry.frontmatter;
		const mode = asString(overrides["mode"] ?? (freshFm as Record<string, unknown>)["mode"], "all").toLowerCase();
		if (mode === "small") {
			renderCharacterSmallCard(plugin, container, freshFm);
		} else {
			await renderCharacterSheet(plugin, container, entry, rollOutput, card);
		}
	} else {
		const fieldDefs = fieldDefsFor(s);
		const data: Record<string, unknown> = Object.assign({}, entry.frontmatter, overrides);
		const table = container.createEl("table", { cls: "cairn-stats" });
		for (const f of fieldDefs[type]) {
			const v = data[f.key];
			if (isEmptyValue(v)) continue;
			const row = table.createEl("tr");
			row.createEl("th", { text: f.label });
			const td = row.createEl("td");
			renderFieldCell(td, plugin, rollOutput, f, v);
		}
		if (table.childElementCount === 0) table.remove();
		else container.insertBefore(table, rollOutput);

		const knownKeys = new Set(fieldDefs[type].map((f) => f.key));
		const extraKeys = Object.keys(overrides).filter((k) => !knownKeys.has(k));
		if (extraKeys.length > 0) {
			const notes = container.createDiv({ cls: "cairn-notes" });
			notes.createEl("strong", { text: s.card.sessionNotesLabel });
			notes.createSpan({ text: extraKeys.map((k) => `${k}: ${String(overrides[k])}`).join(" · ") });
		}
	}

	const body = container.createDiv({ cls: "cairn-description" });
	try {
		let markdown = "";
		let sourcePath = "";
		if (entry.file) {
			markdown = await plugin.app.vault.cachedRead(entry.file);
			sourcePath = entry.file.path;
		} else {
			markdown = entry.description;
		}
		// Never re-render ```cairn blocks inside the description: this
		// prevents a card (e.g. a character sheet) from re-rendering itself
		// if its own body contains the block that generated it, which would
		// hang Obsidian in an infinite render loop.
		markdown = noteBody(markdown);
		if (type === "character") {
			// The sheet has already been rendered above; the rest of the
			// note's body (background, long notes, etc.) can be read by
			// opening the note.
			markdown = "";
		}
		if (markdown) {
			const renderer = MarkdownRenderer as unknown as {
				render?: (app: App, md: string, el: HTMLElement, path: string, comp: Component) => Promise<void>;
				renderMarkdown?: (md: string, el: HTMLElement, path: string, comp: Component) => Promise<void>;
			};
			if (renderer.render) {
				await renderer.render(plugin.app, markdown, body, sourcePath, content);
			} else if (renderer.renderMarkdown) {
				await renderer.renderMarkdown(markdown, body, sourcePath, content);
			}
		} else {
			body.remove();
		}
	} catch {
		/* if reading fails, the description is skipped */
	}

	if (type === "background") renderBackgroundTables(container, plugin, rollOutput, entry.frontmatter.tables);
}
