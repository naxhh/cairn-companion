import { App, Modal, Notice, Setting, stringifyYaml, TFile } from "obsidian";
import type CairnPlugin from "./main";
import type { CairnEntry } from "./indexer";
import type { CairnStrings } from "./i18n";
import { BUILTIN_TRAITS, TraitKey } from "./data";
import { Lookup, newEntries } from "./items";
import { Attributes, Named, NewCharacter, rollAttributes, rollCharacter, swapAttributes } from "./rules";
import { cairnBodyBlock } from "./templates";
import { asList, BackgroundTable, Grant, readGearItem } from "./values";
import { asString, noteBody } from "./utils";

const SWAPS = ["fue-des", "fue-vol", "des-vol"] as const;

/** Asks for what the player chooses. The rest is rolled when creating the note. */
export class NewCharacterModal extends Modal {
	private s: CairnStrings;
	private backgrounds: CairnEntry[];
	private background: CairnEntry;
	private name = "";
	private rolled: Attributes = rollAttributes();
	private swap = "";
	private youngest = false;

	constructor(app: App, private plugin: CairnPlugin) {
		super(app);
		this.s = plugin.strings();
		this.backgrounds = plugin.index.list("background");
		this.randomBackground();
	}

	private randomBackground() {
		this.background = this.backgrounds[Math.floor(Math.random() * this.backgrounds.length)];
		this.randomName();
	}

	private names(): string[] {
		return asList(this.background.frontmatter.names).map((n) => asString(n));
	}

	private randomName() {
		const names = this.names();
		this.name = names[Math.floor(Math.random() * names.length)] ?? "";
	}

	private attributes(): Attributes {
		const [one, other] = this.swap.split("-") as (keyof Attributes)[];
		return this.swap ? swapAttributes(this.rolled, one, other) : this.rolled;
	}

	onOpen() {
		this.draw();
	}

	private draw() {
		const { contentEl, s } = this;
		contentEl.empty();
		contentEl.createEl("h3", { text: s.newCharacter.title });

		new Setting(contentEl)
			.setName(s.types.background)
			.addDropdown((d) => {
				this.backgrounds.forEach((b, i) => void d.addOption(String(i), b.name));
				d.setValue(String(this.backgrounds.indexOf(this.background))).onChange((i) => {
					this.background = this.backgrounds[Number(i)];
					this.randomName();
					this.draw();
				});
			})
			.addExtraButton((b) =>
				b.setIcon("dices").setTooltip(s.newCharacter.reroll).onClick(() => {
					this.randomBackground();
					this.draw();
				})
			);

		const names = this.names();
		const nameSetting = new Setting(contentEl).setName(s.newCharacter.name);
		if (names.length > 0) {
			nameSetting.addDropdown((d) => {
				names.forEach((n) => void d.addOption(n, n));
				d.setValue(this.name).onChange((n) => {
					this.name = n;
					this.draw();
				});
			});
		}
		nameSetting.addText((t) => t.setValue(this.name).onChange((n) => (this.name = n.trim())));

		const { fue, des, vol } = this.attributes();
		new Setting(contentEl)
			.setName(s.newCharacter.attributes)
			.setDesc(`${s.sheet.fue} ${fue} · ${s.sheet.des} ${des} · ${s.sheet.vol} ${vol}`)
			.addDropdown((d) => {
				d.addOption("", s.newCharacter.noSwap);
				for (const swap of SWAPS) {
					const [one, other] = swap.split("-") as (keyof Attributes)[];
					d.addOption(swap, s.newCharacter.swap(s.sheet[one], s.sheet[other]));
				}
				d.setValue(this.swap).onChange((v) => {
					this.swap = v;
					this.draw();
				});
			});

		new Setting(contentEl)
			.setName(s.newCharacter.youngest)
			.setDesc(s.newCharacter.youngestDesc)
			.addToggle((t) => t.setValue(this.youngest).onChange((v) => (this.youngest = v)));

		new Setting(contentEl).addButton((b) =>
			b.setButtonText(s.modals.createButton).setCta().onClick(() => void this.create())
		);
	}

	private async create() {
		if (!this.name) {
			new Notice(this.s.newCharacter.nameNeeded);
			return;
		}
		const { plugin } = this;
		const content = await characterNote(plugin, this.name, this.background, this.attributes(), this.youngest);
		const path = await plugin.findNoteOrFreePath("character", this.name);
		if (path instanceof TFile) {
			new Notice(this.s.newCharacter.exists(this.name));
			return;
		}
		this.close();
		try {
			const file = await this.app.vault.create(path, content);
			plugin.reindex();
			await this.app.workspace.getLeaf(false).openFile(file);
		} catch (e) {
			new Notice(this.s.notices.noteCreateFailed(String(e)));
		}
	}

	onClose() {
		this.contentEl.empty();
	}
}

/** The text of an entry. If it's a note, its body without the title. */
async function descriptionOf(plugin: CairnPlugin, entry: CairnEntry): Promise<string> {
	if (!entry.file) return entry.description;
	return noteBody(await plugin.app.vault.cachedRead(entry.file)).replace(/^# .*\n*/, "");
}

/** What an entry gives. Notes may write the gear as text. */
function grantOf(entry: CairnEntry): Grant {
	return { ...(entry.frontmatter as Grant), gear: asList(entry.frontmatter.gear).map(readGearItem) };
}

/** Rolls the rest of the character and writes its note. */
async function characterNote(
	plugin: CairnPlugin,
	name: string,
	background: CairnEntry,
	attributes: Attributes,
	youngest: boolean
): Promise<string> {
	const s = plugin.strings();
	const { language } = plugin.settings;
	const named = (type: "bond" | "omen") =>
		Promise.all(
			plugin.index.list(type).map(async (e): Promise<Named & Grant> => ({
				...grantOf(e),
				name: e.name,
				description: await descriptionOf(plugin, e),
			}))
		);

	const tables = asList(background.frontmatter.tables) as BackgroundTable[];
	const character = rollCharacter(
		{
			background: { ...grantOf(background), tables },
			traits: BUILTIN_TRAITS[language],
			bonds: await named("bond"),
			omens: await named("omen"),
		},
		youngest
	);
	const text = { name: background.name, description: await descriptionOf(plugin, background) };
	return (
		`---\n${stringifyYaml(characterFields(name, background.name, attributes, character, plugin.objectLookup, s))}---\n\n` +
		`# ${name}\n\n${cairnBodyBlock("character", name)}\n\n${characterBody(text, tables, character, s)}\n`
	);
}

function characterFields(
	name: string,
	background: string,
	{ fue, des, vol }: Attributes,
	{ hp, age, gold, gear }: NewCharacter,
	lookup: Lookup,
	s: CairnStrings
): Record<string, unknown> {
	const isPetty = (item: { quality?: string[] }) => !!item.quality?.includes("petty");
	return {
		cairn_type: "character",
		name,
		player: "",
		background,
		fue,
		fue_max: fue,
		des,
		des_max: des,
		vol,
		vol_max: vol,
		pg: hp,
		pg_max: hp,
		armor: "",
		fatigue: 0,
		deprived: false,
		critical: false,
		gold,
		age,
		inventory: newEntries(gear.filter((g) => !isPetty(g)), lookup, s),
		insignificant: newEntries(gear.filter(isPetty), lookup, s),
		notes: "",
		mode: "all",
	};
}

function characterBody(background: Named, tables: BackgroundTable[], character: NewCharacter, s: CairnStrings): string {
	const section = (title: string, ...paragraphs: string[]) => [`## ${title}`, ...paragraphs.filter(Boolean)].join("\n\n");
	const named = (list: Named[]) => list.map((x) => `**${x.name}**. ${x.description}`);
	const traits = Object.entries(character.traits).map(([k, v]) => `- ${s.newCharacter.traits[k as TraitKey]}: ${v}`);
	const { omen, secretOmens } = character;
	return [
		section(s.newCharacter.traitsTitle, traits.join("\n")),
		section(
			`${s.types.background}: ${background.name}`,
			background.description,
			...character.rows.map((r, i) => `**${tables[i].question}** ${r.name ? `${r.name}. ` : ""}${r.text}`)
		),
		section(s.types.bond, ...named(character.bonds)),
		...(omen ? [section(s.types.omen, ...named([omen]))] : []),
		...(secretOmens.length > 0 ? [section(s.newCharacter.secretOmen, ...named(secretOmens))] : []),
	].join("\n\n");
}
