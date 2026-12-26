import {
	App,
	Editor,
	MarkdownPostProcessorContext,
	Notice,
	Plugin,
	PluginSettingTab,
	SettingDefinitionItem,
	TAbstractFile,
	TFile,
	normalizePath,
	stringifyYaml,
	getLanguage,
} from "obsidian";

import { DATA_TYPES, TYPES, CairnType } from "./types";
import { DEFAULT_SETTINGS, CairnSettings, Language  } from "./settings";
import { CairnIndex, CairnEntry } from "./indexer";
import { DiceRoller } from "./dice";
import { cairnMarkdownBlockProcessor, ParsedCairnBlock } from "./block";
import { GuardianToolsModal, GuardianEventTables } from "./guardian";
import { getStrings, CairnStrings } from "./i18n";
import { CairnCard } from "./card";
import { fieldDefsFor } from "./fields";
import { templatesFor } from "./templates";
import { CairnFieldSuggest } from "./suggest";
import { NewCharacterModal } from "./new-character";
import { TypePickerModal, TextInputModal, RandomEntryModal } from "./modals";
import { createSamples as createExampleNotes } from "./examples";
import { CairnAutoLinker } from "./autolink";

export default class CairnPlugin extends Plugin {
	settings: CairnSettings;
	index: CairnIndex;
	private reindexTimer: number | null = null;
	private changedFiles = new Set<TFile>(); // to be read by the next reindex
	private autoLinker: CairnAutoLinker = new CairnAutoLinker(this);
	public diceRoller: DiceRoller = new DiceRoller();
	cards: Set<CairnCard> = new Set(); // cards on screen, redrawn after a reindex
	unloaded = false; // tells open tooltips to close

	objectLookup = (name: string) => this.index.find("object", name)?.frontmatter;

	strings(): CairnStrings {
		return getStrings(this.settings.language);
	}

	eventTables(): GuardianEventTables {
		return { dungeonEvents: this.index.dungeonEvents, wildernessEvents: this.index.wildernessEvents };
	}

	async onload() {
		await this.loadSettings();
		this.index = new CairnIndex(this.app, this.settings);

		// Built-in entries are available right away. Notes are added once
		// Obsidian has loaded the vault and parsed it.
		this.reindex();
		this.app.workspace.onLayoutReady(() => {
			this.reindex();
		});
		const resolved = this.app.metadataCache.on("resolved", () => {
			this.app.metadataCache.offref(resolved);
			this.reindex();
		});
		this.registerEvent(resolved);

		this.registerMarkdownCodeBlockProcessor("cairn", (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
			const parsed: ParsedCairnBlock | undefined = cairnMarkdownBlockProcessor(source, el, this.strings(), this.eventTables(), this.diceRoller);
			if (!parsed || !(parsed.type && parsed.type !== "tools" && TYPES.includes(parsed.type))) return;

			ctx.addChild(new CairnCard(this, el, parsed.type, parsed.name, parsed.overrides));
		});

		// Detects mentions of known names in plain text (reading view) and
		// turns them into links with a hover preview.
		this.registerMarkdownPostProcessor((el) => {
			if (!this.settings.autoLink) return;
			this.autoLinker.linkElement(el);
		});

		this.registerEditorSuggest(new CairnFieldSuggest(this.app, this));

		this.addCommand({
			id: "cairn-reindex",
			name: this.strings().commands.reindex,
			callback: () => {
				this.reindex();
				new Notice(this.strings().settings.reindexNotice(this.countEntries()));
			},
		});

		this.addCommand({
			id: "cairn-insert-reference",
			name: this.strings().commands.insertReference,
			editorCallback: (editor: Editor) => {
				new TypePickerModal(this.app, this, editor).open();
			},
		});

		this.addCommand({
			id: "cairn-random-entry",
			name: this.strings().commands.randomEntry,
			callback: () => {
				new RandomEntryModal(this.app, this).open();
			},
		});

		this.addCommand({
			id: "cairn-guardian-tools",
			name: this.strings().commands.guardianTools,
			callback: () => {
				new GuardianToolsModal(this.app, this.strings(), this.eventTables(), this.diceRoller).open();
			},
		});

		this.addCommand({
			id: "cairn-new-character",
			name: this.strings().commands.newCharacter,
			callback: () => {
				const s = this.strings();
				new TextInputModal(this.app, s.modals.newCharacterPrompt, s, async (rawName) => {
					if (!rawName) return;
					const file = await this.createEntryNote("character", rawName);
					if (file) {
						this.reindex();
						await this.app.workspace.getLeaf(false).openFile(file);
					}
				}).open();
			},
		});

		this.addCommand({
			id: "cairn-roll-character",
			name: this.strings().commands.rollCharacter,
			callback: () => {
				new NewCharacterModal(this.app, this).open();
			},
		});

		for (const type of DATA_TYPES) {
			this.addCommand({
				id: `cairn-new-${type}`,
				name: this.strings().createLabels[type],
				callback: () => {
					const s = this.strings();
					new TextInputModal(this.app, s.createLabels[type], s, async (rawName) => {
						if (!rawName) return;
						const file = await this.createEntryNote(type, rawName);
						if (file) {
							this.reindex();
							await this.app.workspace.getLeaf(false).openFile(file);
						}
					}).open();
				},
			});
		}

		this.addSettingTab(new CairnSettingTab(this.app, this, this.diceRoller));

		// Deleting or moving a folder also sends an event for each file in it.
		const onChange = (file: TAbstractFile) => {
			if (file instanceof TFile) this.scheduleReindex(file);
		};
		this.registerEvent(this.app.metadataCache.on("changed", onChange));
		this.registerEvent(this.app.vault.on("delete", onChange));
		this.registerEvent(this.app.vault.on("rename", onChange));
	}

	onunload() {
		this.unloaded = true;
		this.cards.clear();
		if (this.reindexTimer) window.clearTimeout(this.reindexTimer);
	}

	countEntries(): number {
		return TYPES.reduce((n, t) => n + this.index.list(t).length, 0);
	}

	/** Reads a changed note again, once there have been no changes for a moment. */
	scheduleReindex(file?: TFile) {
		if (!this.settings.autoReindex) return;
		if (file) this.changedFiles.add(file);
		if (this.reindexTimer) window.clearTimeout(this.reindexTimer);
		this.reindexTimer = window.setTimeout(() => {
			const changed = [...this.changedFiles].filter((f) => this.index.update(f));
			this.changedFiles.clear();
			if (changed.length > 0) this.afterIndexChange();
		}, 500);
	}

	/** Reads the whole vault again. */
	reindex() {
		this.changedFiles.clear();
		this.index.rebuild();
		this.afterIndexChange();
	}

	private afterIndexChange() {
		this.autoLinker.rebuild();
		for (const card of this.cards) card.refresh();
	}

	async ensureFolder(path: string) {
		const parts = path.split("/").filter(Boolean);
		let cur = "";
		for (const p of parts) {
			cur = cur ? cur + "/" + p : p;
			if (!this.app.vault.getAbstractFileByPath(cur)) {
				try {
					await this.app.vault.createFolder(cur);
				} catch {
					/* already exists, continue */
				}
			}
		}
	}

	/** The note that already holds this entry, or a free path to create it at. */
	async findNoteOrFreePath(type: CairnType, name: string): Promise<TFile | string> {
		const folderPath = this.settings.defaultFolder;
		await this.ensureFolder(folderPath);
		const label = this.strings().types[type];
		for (let i = 0; ; i++) {
			const suffix = i === 0 ? "" : i === 1 ? ` (${label})` : ` (${label} ${i})`;
			const safeName = (name + suffix).replace(/[\\/:*?"<>|]/g, "-");
			const path = normalizePath(`${folderPath}/${safeName}.md`);
			// Ignore case: "Shield.md" and "shield.md" are the same file on Windows and macOS.
			const existing = this.app.vault.getMarkdownFiles().find((f) => f.path.toLowerCase() === path.toLowerCase());
			if (!existing) return path;
			if ((await this.noteType(existing)) === type) return existing;
		}
	}

	private async noteType(file: TFile): Promise<unknown> {
		const cache = this.app.metadataCache.getFileCache(file);
		if (cache) return cache.frontmatter?.["cairn_type"];
		// Just created, not parsed by Obsidian yet.
		const raw = await this.app.vault.cachedRead(file);
		return raw.match(/^cairn_type:\s*["']?(\w+)/m)?.[1];
	}

	async createEntryNote(type: CairnType, name: string): Promise<TFile | null> {
		const path = await this.findNoteOrFreePath(type, name);
		if (path instanceof TFile) return path;
		try {
			return await this.app.vault.create(path, templatesFor(this.strings())[type](name));
		} catch (e) {
			new Notice(this.strings().notices.noteCreateFailed(String(e)));
			return null;
		}
	}

	async materializeBuiltin(entry: CairnEntry): Promise<TFile | null> {
		const path = await this.findNoteOrFreePath(entry.type, entry.name);
		if (path instanceof TFile) {
			new Notice(this.strings().notices.copyExists);
			return path;
		}
		const fmObj: Record<string, unknown> = { cairn_type: entry.type, name: entry.name };
		if (entry.aliases.length > 0) fmObj.aliases = entry.aliases;
		// Structured values are written as text, which is easier to edit.
		const defs = fieldDefsFor(this.strings())[entry.type];
		for (const [key, value] of Object.entries(entry.frontmatter)) {
			const format = value && typeof value === "object" ? defs.find((f) => f.key === key)?.format : undefined;
			fmObj[key] = format ? format(value) : value;
		}
		try {
			const yamlStr = stringifyYaml(fmObj);
			const content = `---\n${yamlStr}---\n\n${entry.description || ""}\n`;
			return await this.app.vault.create(path, content);
		} catch (e) {
			new Notice(this.strings().notices.copyCreateFailed(String(e)));
			return null;
		}
	}

	private async writeFrontmatter(file: TFile, fn: (fm: Record<string, unknown>) => void) {
		// Push back a pending reindex: it would redraw the sheet with the old value.
		this.scheduleReindex();
		await this.app.fileManager.processFrontMatter(file, fn);
	}

	async setCharField(file: TFile, key: string, value: unknown) {
		await this.setCharFields(file, { [key]: value });
	}

	async setCharFields(file: TFile, values: Record<string, unknown>) {
		await this.writeFrontmatter(file, (fm: Record<string, unknown>) => {
			Object.assign(fm, values);
		});
	}

	async editList(file: TFile, field: "inventory" | "insignificant", fn: (list: unknown) => unknown[]) {
		await this.writeFrontmatter(file, (fm: Record<string, unknown>) => {
			fm[field] = fn(fm[field]);
		});
	}

	async createSamples(): Promise<void> {
		return createExampleNotes(this);
	}

	async loadSettings() {
		const loaded = ((await this.loadData()) ?? {}) as Partial<CairnSettings>;
		// No language saved yet (first run): default to the Obsidian UI
		// language when supported, otherwise English.
		if (loaded.language !== "es" && loaded.language !== "en") {
			loaded.language = getLanguage() === "es" ? "es" : "en";
		}

		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.reindex();
	}
}

/* -------------------------------------------------------------------------- */
/*  Settings panel                                                           */
/* -------------------------------------------------------------------------- */

const USAGE_EXAMPLE: Record<Language, string> = {
	es:
		'```cairn\ntype: object\nname: "Espada larga"\n```\n\n' +
		'```cairn\ntype: npc\nname: "Aldric el Comerciante"\nattitude: Amable\nnotas: Debe 40 mo al grupo\n```',
	en:
		'```cairn\ntype: object\nname: "Long sword"\n```\n\n' +
		'```cairn\ntype: npc\nname: "Aldric the Merchant"\nattitude: Friendly\nnotes: Owes the party 40gp\n```',
};

class CairnSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: CairnPlugin, private diceRoller: DiceRoller) {
		super(app, plugin);
		this.diceRoller = diceRoller;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const s = this.plugin.strings();
		const dice = this.diceRoller.hasRollerPlugin();

		return [
			{
				name: s.settings.languageName,
				desc: s.settings.languageDesc,
				control: {
					type: "dropdown",
					key: "language",
					options: { es: s.settings.languageEs, en: s.settings.languageEn },
				},
			},
			{
				name: s.settings.defaultFolderName,
				desc: s.settings.defaultFolderDesc,
				control: {
					type: "text",
					key: "defaultFolder",
					placeholder: DEFAULT_SETTINGS.defaultFolder,
					validate: (value) => (value.trim() ? undefined : s.settings.defaultFolderName),
				},
			},
			{
				name: s.settings.autoLinkName,
				desc: s.settings.autoLinkDesc,
				control: { type: "toggle", key: "autoLink" },
			},
			{
				name: s.settings.minLengthName,
				desc: s.settings.minLengthDesc,
				control: {
					type: "number",
					key: "autoLinkMinLength",
					min: 1,
					step: 1,
					validate: (value) => (Number.isFinite(value) && value > 0 ? undefined : s.settings.minLengthName),
				},
			},
			{
				name: s.settings.autoReindexName,
				desc: s.settings.autoReindexDesc,
				control: { type: "toggle", key: "autoReindex" },
			},
			{
				name: s.settings.reindexNowName,
				render: (setting) => {
					setting.addButton((b) =>
						b.setButtonText(s.settings.reindexButton).onClick(() => {
							this.plugin.reindex();
							new Notice(s.settings.reindexNotice(this.plugin.countEntries()));
						})
					);
				},
			},
			{
				name: s.settings.reloadDataName,
				desc: s.settings.reloadDataDesc,
				render: (setting) => {
					setting.addButton((b) =>
						b.setButtonText(s.settings.reloadButton).onClick(() => {
							this.plugin.reindex();
							new Notice(s.settings.reloadNotice(this.plugin.countEntries()));
						})
					);
				},
			},
			{
				name: s.settings.createSamplesName,
				desc: s.settings.createSamplesDesc,
				render: (setting) => {
					setting.addButton((b) =>
						b.setButtonText(s.settings.createSamplesButton).onClick(async () => {
							await this.plugin.createSamples();
							new Notice(s.settings.createSamplesNotice);
						})
					);
				},
			},
			{
				name: s.settings.diceRollerName,
				desc: dice ? s.settings.diceRollerFound : s.settings.diceRollerNotFound,
			},
			{
				name: s.settings.graphicalDiceName,
				desc: s.settings.graphicalDiceDesc,
				control: { type: "toggle", key: "graphicalDice", disabled: !dice },
			},
			{
				name: s.settings.usageHeading,
				desc:
					s.settings.usageIntro + "\n\n" +
					USAGE_EXAMPLE[this.plugin.settings.language] + "\n\n" +
					s.settings.usageExtraFields + "\n\n" +
					s.settings.usageCommands,
			},
		];
	}

	setControlValue(key: string, value: unknown): void | Promise<void> {
		return (async () => {
			await super.setControlValue(key, value);
			await this.plugin.saveSettings();
			if (key === "language") {
				this.plugin.reindex();
				this.update();
			}
		})();
	}
}
