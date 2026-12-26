import type { TFile } from "obsidian";
import type CairnPlugin from "./main";
import { NamePickerModal } from "./modals";
import { addItem, changeQty, changeUses, readItems, removeItem } from "./items";
import { countSlots, splitDiceText } from "./rules";
import { damageText } from "./values";
import { appendAdvantageButtons } from "./dice-buttons";

interface InventorySectionOptions {
	field: "inventory" | "insignificant";
	title: string;
	countSlots: boolean;
	onChange: () => void; // called after every change
}

/** Adds the section to the sheet. Returns a function that draws it again. */
export function buildInventorySection(
	sheet: HTMLElement,
	plugin: CairnPlugin,
	file: TFile,
	fm: Record<string, unknown>,
	rollOutput: HTMLElement,
	opts: InventorySectionOptions
): () => void {
	const s = plugin.strings();
	const lookup = plugin.objectLookup;
	/** Applies a change on screen right away, and to the note. */
	const change = async (fn: (list: unknown) => unknown[]) => {
		fm[opts.field] = fn(fm[opts.field]);
		draw();
		opts.onChange();
		await plugin.editList(file, opts.field, fn);
	};

	const section = sheet.createDiv({ cls: "cairn-inventory" });
	const header = section.createDiv({ cls: "cairn-inventory-header" });
	header.createEl("strong", { text: opts.title });
	const infoSpan = header.createSpan({ cls: "cairn-slots" });
	const addBtn = header.createEl("button", { text: s.sheet.addObject });
	const list = section.createEl("ul", { cls: "cairn-inventory-list" });

	function draw() {
		const items = readItems(fm[opts.field], lookup);
		if (opts.countSlots) {
			const { used, limit } = countSlots(items, Number(fm.fatigue) || 0);
			infoSpan.setText(s.sheet.slotsSuffix(used, limit));
		} else {
			infoSpan.setText(s.sheet.noSlotSuffix(items.length));
		}
		list.empty();
		if (items.length === 0) {
			list.createEl("li", { text: s.sheet.noItemsYet, cls: "cairn-empty" });
			return;
		}
		for (const item of items) {
			const li = list.createEl("li");
			const name = plugin.index.displayName("object", item.name);
			li.createSpan({ text: name, cls: "cairn-inv-name" });
			if (item.note) li.createSpan({ text: item.note, cls: "cairn-inv-note" });
			li.createSpan({ text: ` ×${item.qty}`, cls: "cairn-inv-qty" });

			const formulas = splitDiceText(damageText(item.damage, s)).flatMap((d) => d.formulas);
			for (const formula of formulas) {
				const rollBtn = li.createEl("button", {
					text: "🎲",
					cls: "cairn-dice-btn",
					attr: { "aria-label": `${s.sheet.rollDamageAria} (${formula})` },
				});
				rollBtn.onclick = () => plugin.diceRoller.roll(rollOutput, formula, name, plugin.settings.graphicalDice);
			}
			if (formulas.length > 0) appendAdvantageButtons(li, plugin, rollOutput, name);

			const button = (parent: HTMLElement, text: string, fn: (list: unknown) => unknown[], label?: string) => {
				const btn = parent.createEl("button", { text, cls: "cairn-inv-btn", attr: label ? { "aria-label": label } : {} });
				btn.onclick = () => change(fn);
			};
			const qtyButtons = li.createSpan({ cls: "cairn-inv-group" });
			button(qtyButtons, "−", (l) => changeQty(l, item.name, -1, lookup));
			button(qtyButtons, "+", (l) => changeQty(l, item.name, 1, lookup));
			if (item.uses !== null) {
				const left = s.values[item.usesUnit](item.maxUses ?? item.uses);
				const uses = li.createSpan({ cls: "cairn-inv-group" });
				uses.createSpan({ text: item.maxUses === null ? left : `${item.uses}/${left}`, cls: "cairn-inv-uses" });
				button(uses, "−", (l) => changeUses(l, item.name, -1, lookup), s.sheet.spendUse);
				button(uses, "+", (l) => changeUses(l, item.name, 1, lookup), s.sheet.recoverUse);
			}
			button(li, "🗑", (l) => removeItem(l, item.name, lookup));
		}
	}
	draw();

	addBtn.onclick = () => {
		const names = plugin.index.list("object").map((e) => e.name);
		new NamePickerModal(plugin.app, names, s.sheet.searchToAdd(opts.title), (chosen) =>
			change((l) => addItem(l, chosen, lookup))
		).open();
	};
	return draw;
}
