import { asString, normalize } from "./utils";
import { Armor, Quality, readArmor, readExtraSlots, readQualities, readUses } from "./values";

// Inventory lists as they are in a character's frontmatter:
//   - {name: "Torch", qty: 2, uses: 3}
// `qty` is how many there are and `uses` what is left of the one in use. Any
// other field of an object (damage, armor, quality...) can be written in the
// item itself, for things that aren't in the catalog.
//
// Older notes have no `uses`: for an object with uses, `qty` was used to count
// them, so {name: "Torch", qty: 3} is one torch with 3 uses left. Notes aren't
// converted, an item is only rewritten when the user changes it.

/** Finds the frontmatter of an object by name. */
export type Lookup = (name: string) => Record<string, unknown> | undefined;

export interface Item {
	name: string;
	qty: number;
	uses: number | null; // null = doesn't have uses
	maxUses: number | null;
	usesUnit: "use" | "charge";
	damage: unknown;
	armor: Armor | null;
	qualities: Quality[];
	extraSlots: number;
}

export function asEntries(list: unknown): unknown[] {
	return Array.isArray(list) ? (list as unknown[]) : [];
}

export function readItem(raw: unknown, lookup: Lookup): Item {
	const own = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : { name: raw };
	const name = asString(own.name);
	const fields = { ...lookup(name), ...own };
	const max = readUses(lookup(name)?.uses);
	const written = own.uses !== undefined && own.uses !== null && own.uses !== "";
	const qty = Number(own.qty ?? 1) || 1;
	const countsUses = !written && max !== null;
	return {
		name,
		qty: countsUses ? 1 : qty,
		uses: written ? readUses(own.uses)?.count ?? 0 : countsUses ? (own.qty === undefined ? max.count : qty) : null,
		maxUses: max?.count ?? null,
		usesUnit: (max ?? readUses(own.uses))?.unit ?? "use",
		damage: fields.damage,
		armor: readArmor(fields.armor),
		qualities: readQualities(fields.quality),
		extraSlots: readExtraSlots(fields),
	};
}

export function readItems(list: unknown, lookup: Lookup): Item[] {
	return asEntries(list).map((raw) => readItem(raw, lookup));
}

/* Changes: each returns a new list where only the item called `name` differs. */

function edit(list: unknown, name: string, lookup: Lookup, change: (item: Item) => void): unknown[] {
	const entries = asEntries(list);
	const index = entries.findIndex((raw) => normalize(readItem(raw, lookup).name) === normalize(name));
	if (index < 0) return entries;
	const raw = entries[index];
	const item = readItem(raw, lookup);
	change(item);
	const { qty, uses } = item;
	const edited = { ...(raw && typeof raw === "object" ? raw : { name: item.name }), qty, ...(uses !== null && { uses }) };
	return entries.flatMap((e, i) => (i !== index ? [e] : qty > 0 ? [edited] : []));
}

export function addItem(list: unknown, name: string, lookup: Lookup): unknown[] {
	const entries = asEntries(list);
	if (entries.some((raw) => normalize(readItem(raw, lookup).name) === normalize(name))) {
		return changeQty(list, name, 1, lookup);
	}
	const uses = readUses(lookup(name)?.uses);
	return [...entries, { name, qty: 1, ...(uses && { uses: uses.count }) }];
}

export function changeQty(list: unknown, name: string, delta: number, lookup: Lookup): unknown[] {
	return edit(list, name, lookup, (item) => (item.qty += delta));
}

export function removeItem(list: unknown, name: string, lookup: Lookup): unknown[] {
	return edit(list, name, lookup, (item) => (item.qty = 0));
}

/** Spends or recovers uses, up to its maximum. When one runs out and there are more, the next one is started. */
export function changeUses(list: unknown, name: string, delta: number, lookup: Lookup): unknown[] {
	return edit(list, name, lookup, (item) => {
		const uses = item.uses ?? 0;
		// An old note can have more than the maximum. They can still be spent.
		const most = Math.max(uses, item.maxUses ?? Infinity);
		item.uses = Math.min(most, Math.max(0, uses + delta));
		if (item.uses === 0 && item.qty > 1 && item.maxUses !== null) {
			item.qty -= 1;
			item.uses = item.maxUses;
		}
	});
}
