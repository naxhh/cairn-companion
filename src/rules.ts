// Cairn 2e rules as plain functions. Nothing here may depend on Obsidian, so
// `npm test` can run it in Node.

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

/* Damage */

const MAX_ARMOR = 3;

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
