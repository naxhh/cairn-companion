// Cairn 2e rules as plain functions. Nothing here may depend on Obsidian, so
// `npm test` can run it in Node.

import type { Armor, BackgroundRow, BackgroundTable, GearItem, Grant } from "./values";

/* Dice */

// d6, 2d6, 1d6+1, d8+d8. In "1d6 - 2d4" the 2 is not a modifier.
const DICE = /\b\d*d\d+(?:\s*\+\s*\d*d\d+)*(?:\s*[+-]\s*\d+(?!\d*d\d))?/gi;

// What separates two attacks sharing one string, ignoring anything inside parentheses.
const ATTACK_SEPARATOR = /(?:\s*[,;/\n]\s*|\s+(?:or|and|o|u|y|e)\s+)(?![^(]*\))/i;

export interface DiceSegment {
	text: string; // exact slice of the source; all slices joined give it back
	label: string; // same, without the leading separator
	formulas: string[];
}

/** Splits "bite (1d10), claws (1d8+1d8)" into one segment per attack. */
export function splitDiceText(text: string): DiceSegment[] {
	const segments: DiceSegment[] = [];
	const matches = [...text.matchAll(DICE)];
	let start = 0;
	let labelStart = 0;
	let formulas: string[] = [];
	matches.forEach((m, i) => {
		formulas.push(m[0].replace(/\s+/g, ""));
		const next = matches[i + 1];
		if (!next) return;
		const end = m.index! + m[0].length;
		const sep = text.slice(end).match(ATTACK_SEPARATOR);
		if (!sep || end + sep.index! >= next.index!) return;
		const cut = end + sep.index!;
		segments.push({ text: text.slice(start, cut), label: text.slice(labelStart, cut), formulas });
		start = cut;
		labelStart = cut + sep[0].length;
		formulas = [];
	});
	segments.push({ text: text.slice(start), label: text.slice(labelStart), formulas });
	return segments;
}

/** "d8+d8+1" → { dice: ["1d8", "1d8"], modifier: 1 } */
export function parseFormula(formula: string): { dice: string[]; modifier: number } {
	const dice: string[] = [];
	let modifier = 0;
	for (const term of formula.match(/[+-]?[^+-]+/g) ?? []) {
		if (/d/i.test(term)) dice.push(term.replace(/^\+/, "").replace(/^d/i, "1d"));
		else modifier += Number(term);
	}
	return { dice, modifier };
}

/** Dice joined by "+" are rolled together and only the highest counts. */
export function combineRolls(rolls: number[], modifier: number): number {
	return Math.max(...rolls) + modifier;
}

/** Rolls a single "NdM" term, adding up its dice. */
export function rollDice(term: string, random: () => number = Math.random): number {
	const [count, sides] = term.split(/d/i).map(Number);
	let total = 0;
	for (let i = 0; i < count; i++) total += 1 + Math.floor(random() * sides);
	return total;
}

/* Inventory */

const SLOTS = 10;

export interface Carried {
	qty: number;
	qualities: string[];
	extraSlots: number;
}

/** Slots taken and slots available. Mounts and carts add slots; they only take some if bulky. */
export function countSlots(items: Carried[], fatigue = 0): { used: number; limit: number } {
	let used = fatigue;
	let limit = SLOTS;
	for (const { qty, qualities, extraSlots } of items) {
		const each = qualities.includes("petty") ? 0 : qualities.includes("bulky") ? 2 : extraSlots > 0 ? 0 : 1;
		used += qty * each;
		limit += qty * extraSlots;
	}
	return { used, limit };
}

/* Armor */

const MAX_ARMOR = 3;

/** Armor given by what is carried: the best base armor plus every "+1", up to 3. */
export function armorFromItems(items: { armor: Armor | null; extraSlots: number }[]): number {
	let base = 0;
	let bonus = 0;
	for (const { armor, extraSlots } of items) {
		// The armor of a mount is its own.
		if (!armor || extraSlots > 0) continue;
		if (armor.bonus) bonus += armor.value;
		else base = Math.max(base, armor.value);
	}
	return Math.min(MAX_ARMOR, base + bonus);
}

/* Saves */

/** 1 always succeeds and 20 always fails. */
export function saveSucceeds(roll: number, stat: number): boolean {
	return roll === 1 || (roll !== 20 && roll <= stat);
}

/* New characters */

export interface Attributes {
	fue: number;
	des: number;
	vol: number;
}

export function rollAttributes(random: () => number = Math.random): Attributes {
	return { fue: rollDice("3d6", random), des: rollDice("3d6", random), vol: rollDice("3d6", random) };
}

export function swapAttributes(a: Attributes, one: keyof Attributes, other: keyof Attributes): Attributes {
	return { ...a, [one]: a[other], [other]: a[one] };
}

export interface Named {
	name: string;
	description: string;
}

export interface CharacterSources {
	background: Grant & { tables: BackgroundTable[] };
	traits: Record<string, string[]>;
	bonds: (Named & Grant)[];
	omens: Named[];
}

export interface NewCharacter {
	hp: number;
	age: number;
	gold: number;
	traits: Record<string, string>;
	rows: BackgroundRow[]; // the result of each of the background's tables
	bonds: Named[];
	omen: Named | null; // only for the youngest character
	secretOmens: Named[]; // from the background, which asks to keep them private
	gear: GearItem[];
}

/** Everything that is rolled for a character besides the attributes. */
export function rollCharacter(from: CharacterSources, youngest: boolean, random: () => number = Math.random): NewCharacter {
	const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
	const amount = (text: string) => (/d/i.test(text) ? rollDice(text, random) : Number(text));
	/** Rolls several times on a table, without repeating results. */
	const pickSeveral = <T>(list: T[], count: number): T[] => {
		const left = [...list];
		const picked: T[] = [];
		while (picked.length < count && left.length > 0) picked.push(...left.splice(Math.floor(random() * left.length), 1));
		return picked;
	};

	const rows = from.background.tables.map((t) => pick(t.rows));
	const extraRolls = [from.background, ...rows].flatMap((g) => g.rolls ?? []);
	const secretCount = extraRolls.filter((r) => r === "omen").length;
	const bonds = pickSeveral(from.bonds, 1 + extraRolls.filter((r) => r === "bond").length);
	const omens = pickSeveral(from.omens, secretCount + (youngest ? 1 : 0));

	const grants: Grant[] = [from.background, ...rows, ...bonds];
	const items = grants.flatMap((g) => g.gear ?? []);
	const coins = [...grants, ...items].flatMap((g) => g.gold ?? []);
	const extraHp = grants.flatMap((g) => g.hp ?? []);
	return {
		hp: extraHp.reduce((n, hp) => n + amount(hp), rollDice("1d6", random)),
		age: rollDice("2d20", random) + 10,
		gold: coins.reduce((n, c) => n + amount(c), 0),
		traits: Object.fromEntries(Object.entries(from.traits).map(([k, list]) => [k, pick(list)])),
		rows,
		bonds,
		omen: omens[secretCount] ?? null,
		secretOmens: omens.slice(0, secretCount),
		// Coins were counted already. "fromTable": one of the rows has the item.
		gear: items.filter((i) => !i.gold && !i.fromTable),
	};
}

/* Damage */

export interface DamageResult {
	absorbed: number;
	hp: number;
	hpLost: number;
	str: number;
	strLost: number;
	scar: number | null; // scars table entry
	criticalSave: boolean;
	dead: boolean;
}

export function applyDamage(target: { hp: number; str: number; armor: number }, damage: number): DamageResult {
	const absorbed = Math.min(damage, Math.max(0, Math.min(MAX_ARMOR, target.armor)));
	const dealt = damage - absorbed;
	const hpLost = Math.min(Math.max(0, target.hp), dealt);
	const overflow = dealt - hpLost;
	const hp = target.hp - hpLost;
	const str = overflow > 0 ? Math.max(0, target.str - overflow) : target.str;
	const dead = overflow > 0 && str === 0;
	return {
		absorbed,
		hp,
		hpLost,
		str,
		strLost: target.str - str,
		scar: hpLost > 0 && hp === 0 && overflow === 0 ? hpLost : null,
		criticalSave: overflow > 0 && !dead,
		dead,
	};
}
