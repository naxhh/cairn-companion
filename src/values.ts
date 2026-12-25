import type { CairnStrings } from "./i18n";
import { asString } from "./utils";

// Values of the catalog fields. The catalog stores them structured and without
// words, so they are the same in every language. Notes may also write them as
// text ("1d6 (blast)", "+1", "3 uses", ["Bulky"]), in any language: everything
// here takes both.

export type StatKey = "fue" | "des" | "vol";
export type Quality = "petty" | "bulky" | "relic" | "slow";

export interface Damage {
	dice: string[]; // rolled together, only the highest counts
	flat?: number; // fixed damage, for what has no dice
	stat?: StatKey; // damages this attribute instead of HP
	blast?: boolean;
	ignoresArmor?: boolean;
}

export interface Attack extends Damage {
	name: string;
	or?: boolean; // alternative to the previous attack
}

export interface Armor {
	value: number;
	bonus?: boolean; // "+1": added to other armor
}

export interface Uses {
	count: number;
	unit: "use" | "charge";
}

/** Something a background or a hireling starts with. */
export interface GearItem {
	id?: string; // of the catalog object, if there is one
	name?: string;
	gold?: string; // coins instead of an object: "3d6"
	damage?: Damage;
	armor?: Armor;
	uses?: Uses;
	quality?: Quality[];
	extraSlots?: number;
	note?: string;
	fromTable?: boolean; // one of the tables says which one it is
}

/** What a background gives besides its gear, or one of the rows of its tables. */
export interface Grant {
	gear?: GearItem[];
	gold?: string; // coins: "20", "1d6"
	hp?: string; // added to the HP: "1d4"
	rolls?: ("bond" | "omen")[]; // one more roll on these
}

export interface BackgroundRow extends Grant {
	name?: string;
	text: string;
}

export interface BackgroundTable {
	question: string;
	rows: BackgroundRow[]; // six, for a d6
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export const asList = (v: unknown): unknown[] => (Array.isArray(v) ? (v as unknown[]) : v === undefined || v === null || v === "" ? [] : [v]);

/* Reading */

const DICE_TERM = String.raw`\d*d\d+(?:\s*\+\s*\d*d\d+)*`;

/** Starting gear written as text: "Rations (3 uses)", "3d6 gold pieces", "Sword (1d6, Bulky)". */
export function readGearItem(v: unknown): GearItem {
	if (isObject(v)) return v;
	const text = asString(v).trim();
	const coins = text.match(new RegExp(`^(${DICE_TERM}|\\d+)\\s*(?:gold|gp|monedas|mo\\b|oro)`, "i"));
	if (coins) return { gold: coins[1] };

	const [, name, details] = text.match(/^(.*?)\s*\((.*)\)$/) ?? [null, text, ""];
	const item: GearItem = { name };
	const notes: string[] = [];
	for (const part of details.split(/\s*,\s*/).filter(Boolean)) {
		const armor = part.match(/^(\+?\s*\d)\s*(?:de\s+)?arm|^arm\w*\s*(\+?\s*\d)$/i);
		const qualities = readQualities(part);
		if (new RegExp(`^${DICE_TERM}$`, "i").test(part)) item.damage = { dice: part.replace(/\s/g, "").split("+") };
		else if (/^(?:blast|estallido)$/i.test(part) && item.damage) item.damage.blast = true;
		else if (armor) item.armor = readArmor(armor[1] ?? armor[2]) ?? undefined;
		else if (/^\d+\s*(?:use|uso|charge|carga)s?$/i.test(part)) item.uses = readUses(part) ?? undefined;
		else if (/^\+\d+\s*(?:slot|espacio)s?$/i.test(part)) item.extraSlots = readExtraSlots({ quality: part });
		else if (qualities.length > 0 && /^\S+$/.test(part)) item.quality = [...(item.quality ?? []), ...qualities];
		else notes.push(part);
	}
	if (notes.length > 0) item.note = notes.join(", ");
	return item;
}

export function readArmor(v: unknown): Armor | null {
	if (isObject(v)) return v as unknown as Armor;
	const m = asString(v).match(/^\s*(\+?)\s*(\d+)/);
	return m ? { value: Number(m[2]), ...(m[1] && { bonus: true }) } : null;
}

export function readUses(v: unknown): Uses | null {
	if (isObject(v)) return v as unknown as Uses;
	const text = asString(v);
	const count = Number(text.match(/\d+/)?.[0] ?? 0);
	return count > 0 ? { count, unit: /charge|carga/i.test(text) ? "charge" : "use" } : null;
}

const QUALITY_WORDS: [Quality, RegExp][] = [
	["petty", /petty|insignifican/i],
	["bulky", /bulky|voluminos/i],
	["relic", /relic|reliquia/i],
	["slow", /slow|lent[oa]/i],
];

export function readQualities(v: unknown): Quality[] {
	const text = asList(v).map((q) => asString(q)).join(" ");
	return QUALITY_WORDS.filter(([, re]) => re.test(text)).map(([q]) => q);
}

/** Slots a cart or a mount adds. Notes may write it as a quality: "+4 slots". */
export function readExtraSlots(fields: Record<string, unknown>): number {
	const inQuality = asList(fields.quality).map((q) => asString(q).match(/^\s*\+(\d+)/)?.[1]);
	return Number(fields.extraSlots ?? inQuality.find((n) => n !== undefined) ?? 0) || 0;
}

/* As text */

/** "1d6+1d6", "1d12, blast", "4, to STR" */
function damageParts(d: Damage, s: CairnStrings): string[] {
	return [
		d.dice?.length > 0 ? d.dice.join("+") : asString(d.flat),
		d.stat ? s.values.toStat(s.sheet[d.stat]) : "",
		d.blast ? s.values.blast : "",
		d.ignoresArmor ? s.values.ignoresArmor : "",
	].filter(Boolean);
}

const withNotes = (text: string, notes: string[]) => (notes.length > 0 ? `${text} (${notes.join(", ")})` : text);

export function damageText(v: unknown, s: CairnStrings): string {
	if (!isObject(v)) return asString(v);
	const [amount, ...notes] = damageParts(v as unknown as Damage, s);
	return withNotes(amount, notes);
}

export function attackTexts(v: unknown, s: CairnStrings): string[] {
	const out: string[] = [];
	for (const a of asList(v)) {
		if (!isObject(a)) {
			out.push(asString(a));
			continue;
		}
		const attack = a as unknown as Attack;
		const text = withNotes(attack.name, damageParts(attack, s));
		if (attack.or && out.length > 0) out.push(`${out.pop()} ${s.values.or} ${text}`);
		else out.push(text);
	}
	return out;
}

export function armorText(v: unknown): string {
	if (!isObject(v)) return asString(v);
	const { value, bonus } = v as unknown as Armor;
	return bonus ? `+${value}` : String(value);
}

export function usesText(v: unknown, s: CairnStrings): string {
	if (!isObject(v)) return asString(v);
	const { count, unit } = v as unknown as Uses;
	return s.values[unit](count);
}

export function qualityTexts(v: unknown, s: CairnStrings): string[] {
	return asList(v).map((q) => (s.values.quality as Record<string, string>)[asString(q)] ?? asString(q));
}

export function gearTexts(v: unknown, s: CairnStrings): string[] {
	return asList(v).map((g) => {
		if (!isObject(g)) return asString(g);
		const item = g as GearItem;
		if (item.gold) return s.values.gold(item.gold);
		const damage = item.damage ? damageParts(item.damage, s) : [];
		if (item.damage?.stat) damage.splice(0, 2, `${damage[0]} ${damage[1]}`); // "4 to STR"
		return withNotes(item.name ?? "", [
			...damage,
			...(item.armor ? [s.values.armor(armorText(item.armor))] : []),
			...(item.note ? [item.note] : []),
			...(item.extraSlots ? [s.values.slots(item.extraSlots)] : []),
			...qualityTexts(item.quality, s),
			...(item.uses ? [usesText(item.uses, s)] : []),
		]);
	});
}
