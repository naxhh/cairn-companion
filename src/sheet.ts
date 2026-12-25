import type { TFile } from "obsidian";
import type { RollTableEntry } from "./types";
import type { CairnEntry } from "./indexer";
import type { CairnStrings } from "./i18n";
import type CairnPlugin from "./main";
import type { CairnCard } from "./card";
import { asString } from "./utils";
import { applyDamage } from "./rules";
import { buildInventorySection } from "./inventory";

function renderScar(outputEl: HTMLElement, pgLost: number, s: CairnStrings, scars: RollTableEntry[]) {
	const idx = Math.min(scars.length, Math.max(1, Math.round(pgLost))) - 1;
	const c = scars[idx];
	outputEl.addClass("cairn-cicatriz");
	outputEl.createSpan({ text: `⚠️ ${s.sheet.scarsWarning(pgLost)}`, cls: "cairn-roll-label" });
	outputEl.createEl("strong", { text: c.title + ": " });
	outputEl.createSpan({ text: c.effect });
}

function numOrEmpty(v: string): number | "" {
	if (v.trim() === "") return "";
	const n = Number(v);
	return Number.isNaN(n) ? "" : n;
}

function statOrDash(v: unknown): string {
	return v === undefined || v === null || v === "" ? "—" : asString(v, "—");
}

export function renderCharacterSmallCard(container: HTMLElement, entry: CairnEntry, fm: Record<string, unknown>, s: CairnStrings) {
	const small = container.createDiv({ cls: "cairn-sheet-small" });

	const stats = small.createDiv({ cls: "cairn-small-stats" });
	for (const [key, label] of [
		["fue", s.sheet.fue],
		["des", s.sheet.des],
		["vol", s.sheet.vol],
	] as const) {
		const box = stats.createDiv({ cls: "cairn-small-stat" });
		box.createDiv({ cls: "cairn-small-stat-value", text: statOrDash(fm[key]) });
		box.createDiv({ cls: "cairn-small-stat-label", text: label });
	}

	const bottom = small.createDiv({ cls: "cairn-small-stats cairn-small-bottom" });
	const hpBox = bottom.createDiv({ cls: "cairn-small-stat" });
	hpBox.createDiv({ cls: "cairn-small-stat-value", text: statOrDash(fm["pg"]) });
	hpBox.createDiv({ cls: "cairn-small-stat-label", text: s.sheet.small.hp });

	const armorBox = bottom.createDiv({ cls: "cairn-small-stat" });
	armorBox.createDiv({ cls: "cairn-small-stat-value", text: statOrDash(fm["armor"]) });
	armorBox.createDiv({ cls: "cairn-small-stat-label", text: s.sheet.small.armor });
}

export async function renderCharacterSheet(
	plugin: CairnPlugin,
	container: HTMLElement,
	entry: CairnEntry,
	rollOutput: HTMLElement,
	card: CairnCard
) {
	const s = plugin.strings();
	const file = entry.file;
	if (!file) return; // characters always live in their own note
	const charFile: TFile = file; // non-null alias, stable inside nested closures

	// Local mutable copy: the UI updates instantly from here, without
	// waiting for Obsidian to re-read the file or the plugin to reindex.
	const fm: Record<string, unknown> = {
		...(plugin.app.metadataCache.getFileCache(file)?.frontmatter ?? entry.frontmatter),
	};
	card.sheetFm = fm;

	const sheet = container.createDiv({ cls: "cairn-sheet" });
	container.insertBefore(sheet, rollOutput);

	const pgBox = sheet.createDiv({ cls: "cairn-stat-box cairn-pg-box" });
	pgBox.createDiv({ cls: "cairn-stat-label", text: s.sheet.hp });
	const pgRow = pgBox.createDiv({ cls: "cairn-stat-inputs" });
	const pgCur = pgRow.createEl("input", { type: "number", cls: "cairn-input-sm" });
	pgCur.value = asString(fm.pg);
	pgCur.onchange = () => {
		const v = numOrEmpty(pgCur.value);
		fm.pg = v;
		void plugin.setCharField(file, "pg", v);
	};
	pgRow.createSpan({ text: "/" });
	const pgMax = pgRow.createEl("input", { type: "number", cls: "cairn-input-sm" });
	pgMax.value = asString(fm.pg_max);
	pgMax.onchange = () => {
		const v = numOrEmpty(pgMax.value);
		fm.pg_max = v;
		void plugin.setCharField(file, "pg_max", v);
	};

	const statInputs: Record<string, HTMLInputElement> = {};
	const dmgRow = pgBox.createDiv({ cls: "cairn-dmg-row" });
	const dmgInput = dmgRow.createEl("input", {
		type: "number",
		cls: "cairn-input-sm",
		attr: { placeholder: s.sheet.damagePlaceholder },
	});
	const dmgBtn = dmgRow.createEl("button", { text: s.sheet.applyDamage });
	dmgBtn.onclick = async () => {
		const dmg = Number(dmgInput.value) || 0;
		if (dmg <= 0) return;
		rollOutput.empty();
		rollOutput.addClass("cairn-roll-output-active");
		rollOutput.removeClass("cairn-cicatriz");
		const hp = numOrEmpty(asString(fm.pg));
		const str = numOrEmpty(asString(fm.fue));
		if (hp === "" || str === "") {
			rollOutput.createSpan({ text: s.sheet.damageNeedsStats });
			return;
		}
		const result = applyDamage({ hp, str, armor: Number(fm.armor) || 0 }, dmg);
		fm.pg = result.hp;
		fm.fue = result.str;
		pgCur.value = String(result.hp);
		statInputs.fue.value = String(result.str);
		dmgInput.value = "";

		rollOutput.createDiv({ text: s.sheet.damageSummary(dmg, result) });
		if (result.scar !== null) renderScar(rollOutput, result.scar, s, plugin.index.scars);
		if (result.dead) rollOutput.createEl("strong", { text: s.sheet.death, cls: "cairn-fail" });
		if (result.criticalSave) {
			rollOutput.createEl("strong", { text: s.sheet.criticalSave });
			const saveBtn = rollOutput.createEl("button", { text: s.sheet.save, cls: "cairn-dice-btn" });
			saveBtn.onclick = () =>
				plugin.diceRoller.rollSave(rollOutput, result.str, s.sheet.saveOf(s.sheet.fue), s, plugin.settings.graphicalDice);
		}
		await plugin.setCharFields(file, { pg: result.hp, fue: result.str });
	};
	const restBtn = pgBox.createEl("button", { text: s.sheet.rest, cls: "cairn-rest-btn" });
	restBtn.onclick = async () => {
		const maxVal = fm.pg_max !== undefined && fm.pg_max !== "" ? fm.pg_max : fm.pg ?? "";
		fm.pg = maxVal;
		pgCur.value = asString(maxVal);
		await plugin.setCharField(file, "pg", maxVal);
	};

	const statsRow = sheet.createDiv({ cls: "cairn-sheet-stats" });
	for (const [key, label] of [
		["fue", s.sheet.fue],
		["des", s.sheet.des],
		["vol", s.sheet.vol],
	] as const) {
		const box = statsRow.createDiv({ cls: "cairn-stat-box" });
		box.createDiv({ cls: "cairn-stat-label", text: label });
		const row = box.createDiv({ cls: "cairn-stat-inputs" });
		const cur = row.createEl("input", { type: "number", cls: "cairn-input-sm" });
		statInputs[key] = cur;
		cur.value = asString(fm[key]);
		cur.onchange = () => {
			const v = numOrEmpty(cur.value);
			fm[key] = v;
			void plugin.setCharField(file, key, v);
		};
		row.createSpan({ text: "/" });
		const max = row.createEl("input", { type: "number", cls: "cairn-input-sm" });
		const maxKey = `${key}_max`;
		max.value = asString(fm[maxKey]);
		max.onchange = () => {
			const v = numOrEmpty(max.value);
			fm[maxKey] = v;
			void plugin.setCharField(file, maxKey, v);
		};
		const rollBtn = box.createEl("button", { text: s.sheet.save, cls: "cairn-dice-btn" });
		rollBtn.onclick = () => plugin.diceRoller.rollSave(rollOutput, Number(fm[key] ?? 0) || 0, s.sheet.saveOf(label), s, plugin.settings.graphicalDice);
	}

	const miscRow = sheet.createDiv({ cls: "cairn-misc-row" });
	const armorWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	armorWrap.createEl("label", { text: s.sheet.armor });
	const armorInput = armorWrap.createEl("input", { type: "number", cls: "cairn-input-sm" });
	armorInput.value = asString(fm.armor);
	armorInput.onchange = () => {
		const v = numOrEmpty(armorInput.value);
		fm.armor = v;
		void plugin.setCharField(file, "armor", v);
	};

	const goldWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	goldWrap.createEl("label", { text: s.sheet.gold });
	const goldInput = goldWrap.createEl("input", { type: "number", cls: "cairn-input-sm" });
	goldInput.value = asString(fm.gold);
	goldInput.onchange = () => {
		const v = numOrEmpty(goldInput.value);
		fm.gold = v;
		void plugin.setCharField(file, "gold", v);
	};

	const ageWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	ageWrap.createEl("label", { text: s.sheet.age });
	const ageInput = ageWrap.createEl("input", { type: "text", cls: "cairn-input-sm" });
	ageInput.value = asString(fm.age);
	ageInput.onchange = () => {
		fm.age = ageInput.value;
		void plugin.setCharField(file, "age", ageInput.value);
	};

	buildInventorySection(sheet, plugin, charFile, fm, rollOutput, {
		field: "inventory",
		title: s.sheet.inventoryTitle,
		countSlots: true,
	});
	buildInventorySection(sheet, plugin, charFile, fm, rollOutput, {
		field: "insignificant",
		title: s.sheet.insignificantTitle,
		countSlots: false,
	});

	const notesBox = sheet.createDiv({ cls: "cairn-notes-box" });
	notesBox.createEl("label", { text: s.sheet.notesLabel });
	const notesArea = notesBox.createEl("textarea");
	notesArea.value = asString(fm.notes);
	notesArea.onchange = () => {
		fm.notes = notesArea.value;
		void plugin.setCharField(file, "notes", notesArea.value);
	};
}
