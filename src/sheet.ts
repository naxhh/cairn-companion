import type { RollTableEntry } from "./types";
import type { CairnEntry } from "./indexer";
import type { CairnStrings } from "./i18n";
import type CairnPlugin from "./main";
import type { CairnCard } from "./card";
import { asString } from "./utils";
import { applyDamage, countSlots } from "./rules";
import { characterArmor, readItems } from "./items";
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

/** A yes/no field, which may be written as text in a note. */
function isOn(v: unknown): boolean {
	return v === true || asString(v).toLowerCase() === "true";
}

export function renderCharacterSmallCard(plugin: CairnPlugin, container: HTMLElement, fm: Record<string, unknown>) {
	const s = plugin.strings();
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
	const { armor } = characterArmor(fm, plugin.objectLookup);
	armorBox.createDiv({ cls: "cairn-small-stat-value", text: String(armor) });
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

	// Local mutable copy: the UI updates instantly from here, without
	// waiting for Obsidian to re-read the file or the plugin to reindex.
	const fm: Record<string, unknown> = {
		...(plugin.app.metadataCache.getFileCache(file)?.frontmatter ?? entry.frontmatter),
	};
	card.sheetFm = fm;

	/** Changes a field on screen right away, and in the note. */
	const set = async (values: Record<string, unknown>) => {
		Object.assign(fm, values);
		drawState();
		await plugin.setCharFields(file, values);
	};
	const inputs: Record<string, HTMLInputElement> = {};
	const numberInput = (parent: HTMLElement, key: string) => {
		const input = parent.createEl("input", { type: "number", cls: "cairn-input-sm" });
		input.value = asString(fm[key]);
		input.onchange = () => void set({ [key]: numOrEmpty(input.value) });
		inputs[key] = input;
		return input;
	};
	const showMessage = () => {
		rollOutput.empty();
		rollOutput.addClass("cairn-roll-output-active");
		rollOutput.removeClass("cairn-cicatriz");
	};

	const sheet = container.createDiv({ cls: "cairn-sheet" });
	container.insertBefore(sheet, rollOutput);
	const warnings = sheet.createDiv({ cls: "cairn-warnings" });

	const pgBox = sheet.createDiv({ cls: "cairn-stat-box cairn-pg-box" });
	pgBox.createDiv({ cls: "cairn-stat-label", text: s.sheet.hp });
	const pgRow = pgBox.createDiv({ cls: "cairn-stat-inputs" });
	numberInput(pgRow, "pg");
	pgRow.createSpan({ text: "/" });
	numberInput(pgRow, "pg_max");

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
		showMessage();
		const hp = numOrEmpty(asString(fm.pg));
		const str = numOrEmpty(asString(fm.fue));
		if (hp === "" || str === "") {
			rollOutput.createSpan({ text: s.sheet.damageNeedsStats });
			return;
		}
		const { armor } = characterArmor(fm, plugin.objectLookup);
		const result = applyDamage({ hp, str, armor }, dmg);
		inputs.pg.value = String(result.hp);
		inputs.fue.value = String(result.str);
		dmgInput.value = "";

		rollOutput.createDiv({ text: s.sheet.damageSummary(dmg, result) });
		if (result.scar !== null) renderScar(rollOutput, result.scar, s, plugin.index.scars);
		if (result.dead) rollOutput.createEl("strong", { text: s.sheet.death, cls: "cairn-fail" });
		if (result.criticalSave) {
			rollOutput.createEl("strong", { text: s.sheet.criticalSave });
			const saveBtn = rollOutput.createEl("button", { text: s.sheet.save, cls: "cairn-dice-btn" });
			saveBtn.onclick = async () => {
				const label = s.sheet.saveOf(s.sheet.fue);
				const saved = await plugin.diceRoller.rollSave(rollOutput, result.str, label, s, plugin.settings.graphicalDice);
				if (saved === false) await set({ critical: true });
			};
		}
		await set({ pg: result.hp, fue: result.str });
	};
	const restBtn = pgBox.createEl("button", { text: s.sheet.rest, cls: "cairn-rest-btn" });
	restBtn.onclick = async () => {
		if (isOn(fm.deprived)) {
			showMessage();
			rollOutput.createSpan({ text: s.sheet.deprivedNoRest });
			return;
		}
		const maxVal = fm.pg_max !== undefined && fm.pg_max !== "" ? fm.pg_max : fm.pg ?? "";
		inputs.pg.value = asString(maxVal);
		await set({ pg: maxVal });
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
		numberInput(row, key);
		row.createSpan({ text: "/" });
		numberInput(row, `${key}_max`);
		const rollBtn = box.createEl("button", { text: s.sheet.save, cls: "cairn-dice-btn" });
		rollBtn.onclick = () => plugin.diceRoller.rollSave(rollOutput, Number(fm[key] ?? 0) || 0, s.sheet.saveOf(label), s, plugin.settings.graphicalDice);
	}

	const stateRow = sheet.createDiv({ cls: "cairn-misc-row" });
	const fatigueWrap = stateRow.createDiv({ cls: "cairn-misc-field" });
	fatigueWrap.createSpan({ text: s.sheet.fatigue });
	const fatigueValue = fatigueWrap.createEl("strong");
	for (const [text, label, delta] of [
		["−", s.sheet.removeFatigue, -1],
		["+", s.sheet.addFatigue, 1],
	] as const) {
		const btn = fatigueWrap.createEl("button", { text, cls: "cairn-inv-btn", attr: { "aria-label": label } });
		btn.onclick = async () => {
			const saved = set({ fatigue: Math.max(0, (Number(fm.fatigue) || 0) + delta) });
			drawInventory();
			await saved;
		};
	}
	for (const key of ["deprived", "critical"] as const) {
		const label = stateRow.createEl("label", { cls: "cairn-misc-field" });
		const box = label.createEl("input", { type: "checkbox" });
		box.onchange = () => void set({ [key]: box.checked });
		inputs[key] = box;
		label.createSpan({ text: s.sheet[key] });
	}

	const miscRow = sheet.createDiv({ cls: "cairn-misc-row" });
	const armorWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	armorWrap.createEl("label", { text: s.sheet.armor });
	numberInput(armorWrap, "armor");
	const armorHint = armorWrap.createSpan({ cls: "cairn-misc-hint" });

	const goldWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	goldWrap.createEl("label", { text: s.sheet.gold });
	numberInput(goldWrap, "gold");

	const ageWrap = miscRow.createDiv({ cls: "cairn-misc-field" });
	ageWrap.createEl("label", { text: s.sheet.age });
	const ageInput = ageWrap.createEl("input", { type: "text", cls: "cairn-input-sm" });
	ageInput.value = asString(fm.age);
	ageInput.onchange = () => void set({ age: ageInput.value });

	/** Shows what is worked out from the other fields. */
	function drawState() {
		fatigueValue.setText(String(Number(fm.fatigue) || 0));
		for (const key of ["deprived", "critical"]) inputs[key].checked = isOn(fm[key]);
		const { fromItems } = characterArmor(fm, plugin.objectLookup);
		inputs.armor.placeholder = String(fromItems);
		armorHint.setText(s.sheet.armorFromItems(fromItems));

		warnings.empty();
		if (isOn(fm.critical)) warnings.createDiv({ text: s.sheet.criticalWarning });
		if (isOn(fm.deprived)) warnings.createDiv({ text: s.sheet.deprivedNoRest });
		const { used, limit } = countSlots(readItems(fm.inventory, plugin.objectLookup), Number(fm.fatigue) || 0);
		if (used > limit) warnings.createDiv({ text: s.sheet.overloaded(used, limit) });
		if (used >= limit && Number(fm.pg) > 0) {
			const full = warnings.createDiv({ text: s.sheet.fullInventory(used, limit) });
			const btn = full.createEl("button", { text: s.sheet.setHpToZero });
			btn.onclick = () => {
				inputs.pg.value = "0";
				void set({ pg: 0 });
			};
		}
	}
	drawState();

	const drawInventory = buildInventorySection(sheet, plugin, file, fm, rollOutput, {
		field: "inventory",
		title: s.sheet.inventoryTitle,
		countSlots: true,
		onChange: drawState,
	});
	buildInventorySection(sheet, plugin, file, fm, rollOutput, {
		field: "insignificant",
		title: s.sheet.insignificantTitle,
		countSlots: false,
		onChange: drawState,
	});

	const notesBox = sheet.createDiv({ cls: "cairn-notes-box" });
	notesBox.createEl("label", { text: s.sheet.notesLabel });
	const notesArea = notesBox.createEl("textarea");
	notesArea.value = asString(fm.notes);
	notesArea.onchange = () => void set({ notes: notesArea.value });
}
