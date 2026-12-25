import type { TFile } from "obsidian";
import type CairnPlugin from "./main";
import { NamePickerModal } from "./modals";
import { asString, normalize } from "./utils";
import { splitDiceText } from "./rules";
import { appendAdvantageButtons } from "./dice-buttons";

export interface InventoryItem {
	name: string;
	qty: number;
}

export function inventoryOf(fm: Record<string, unknown>, field = "inventory"): InventoryItem[] {
	const raw = fm[field];
	if (!Array.isArray(raw)) return [];
	return raw.map((item) => {
		if (typeof item === "string") return { name: item, qty: 1 };
		if (item && typeof item === "object") {
			const o = item as Record<string, unknown>;
			return { name: typeof o.name === "string" ? o.name : "", qty: Number(o.qty ?? 1) || 1 };
		}
		return { name: String(item), qty: 1 };
	});
}

function computeSlots(plugin: CairnPlugin, inventory: InventoryItem[]): number {
	// Each inventory line takes up one slot (0 if Insignificant, 2 if
	// Bulky), regardless of quantity: "Oil can" with 6 uses is still a
	// single object, not 6.
	let total = 0;
	for (const item of inventory) {
		const objEntry = plugin.index.find("object", item.name);
		const quality = objEntry ? objEntry.frontmatter["quality"] : undefined;
		const qArr: string[] = Array.isArray(quality) ? quality.map((s) => String(s).toLowerCase()) : [];
		let perUnit = 1;
		if (qArr.some((q) => q.includes("insignificante") || q.includes("insignificant") || q.includes("petty"))) perUnit = 0;
		else if (qArr.some((q) => q.includes("voluminos") || q.includes("bulky"))) perUnit = 2;
		total += perUnit;
	}
	return total;
}

interface InventorySectionOptions {
	field: "inventory" | "insignificant";
	title: string;
	countSlots: boolean;
}

export function buildInventorySection(
	sheet: HTMLElement,
	plugin: CairnPlugin,
	file: TFile,
	fm: Record<string, unknown>,
	rollOutput: HTMLElement,
	opts: InventorySectionOptions
) {
	const s = plugin.strings();
	let items: InventoryItem[] = inventoryOf(fm, opts.field);
	const syncToFm = () => {
		fm[opts.field] = items.map((i) => ({ name: i.name, qty: i.qty }));
	};

	const section = sheet.createDiv({ cls: "cairn-inventory" });
	const header = section.createDiv({ cls: "cairn-inventory-header" });
	header.createEl("strong", { text: opts.title });
	const infoSpan = header.createSpan({ cls: "cairn-slots" });
	const addBtn = header.createEl("button", { text: s.sheet.addObject });
	const list = section.createEl("ul", { cls: "cairn-inventory-list" });

	function draw() {
		if (opts.countSlots) {
			infoSpan.setText(s.sheet.slotsSuffix(computeSlots(plugin, items)));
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
			li.createSpan({ text: plugin.index.displayName("object", item.name), cls: "cairn-inv-name" });
			li.createSpan({ text: ` ×${item.qty}`, cls: "cairn-inv-qty" });

			const objEntry = plugin.index.find("object", item.name);
			if (objEntry) {
				const dmg = objEntry.frontmatter["damage"];
				if (dmg) {
					for (const formula of splitDiceText(asString(dmg)).flatMap((d) => d.formulas)) {
						const rollBtn = li.createEl("button", {
							text: "🎲",
							cls: "cairn-dice-btn",
							attr: { "aria-label": `${s.sheet.rollDamageAria} (${formula})` },
						});
						rollBtn.onclick = () => plugin.diceRoller.roll(rollOutput, formula, item.name, plugin.settings.graphicalDice);
					}
					appendAdvantageButtons(li, plugin, rollOutput, item.name);
				}
			}

			const minus = li.createEl("button", { text: "−", cls: "cairn-inv-btn" });
			minus.onclick = async () => {
				const idx = items.findIndex((i) => normalize(i.name) === normalize(item.name));
				if (idx >= 0) {
					items[idx].qty -= 1;
					if (items[idx].qty <= 0) items.splice(idx, 1);
				}
				syncToFm();
				draw();
				await plugin.changeListQty(file, opts.field, item.name, -1);
			};
			const plus = li.createEl("button", { text: "+", cls: "cairn-inv-btn" });
			plus.onclick = async () => {
				const idx = items.findIndex((i) => normalize(i.name) === normalize(item.name));
				if (idx >= 0) items[idx].qty += 1;
				syncToFm();
				draw();
				await plugin.changeListQty(file, opts.field, item.name, 1);
			};
			const remove = li.createEl("button", { text: "🗑", cls: "cairn-inv-btn" });
			remove.onclick = async () => {
				const removedQty = item.qty;
				items = items.filter((i) => normalize(i.name) !== normalize(item.name));
				syncToFm();
				draw();
				await plugin.changeListQty(file, opts.field, item.name, -removedQty);
			};
		}
	}
	draw();

	addBtn.onclick = () => {
		const names = plugin.index.list("object").map((e) => e.name);
		new NamePickerModal(plugin.app, names, s.sheet.searchToAdd(opts.title), async (chosen) => {
			const idx = items.findIndex((i) => normalize(i.name) === normalize(chosen));
			if (idx >= 0) items[idx].qty += 1;
			else items.push({ name: chosen, qty: 1 });
			syncToFm();
			draw();
			await plugin.addToList(file, opts.field, chosen);
		}).open();
	};
}
