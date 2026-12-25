// Checks data/: every entry has the right shape, both languages agree on the
// stats, and ids and names are unambiguous.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_CATALOGS, BUILTIN_TRAITS } from "./data";
import type { BuiltinRaw } from "./indexer";
import { getStrings } from "./i18n";
import { splitDiceText } from "./rules";
import { DATA_TYPES } from "./types";
import { asString, normalize } from "./utils";
import { Attack, attackTexts, BackgroundTable, Damage, damageText, GearItem } from "./values";

const LANGUAGES = ["en", "es"] as const;

/* Shapes: one check per key. "!" marks the keys an entry can't miss. */

type Check = (v: unknown) => boolean;
type Shape = Record<string, Check>;

const text: Check = (v) => typeof v === "string" && v.trim() !== "";
const number: Check = (v) => Number.isInteger(v) && (v as number) >= 0;
const flag: Check = (v) => v === true;
const oneOf = (...values: string[]): Check => (v) => values.includes(v as string);
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.length > 0 && v.every(check);
const shape = (keys: Shape): Check => (v) => shapeErrors(v, keys).length === 0;

function shapeErrors(v: unknown, keys: Shape): string[] {
	if (!v || typeof v !== "object") return ["not an object"];
	const entry = v as Record<string, unknown>;
	const known = Object.fromEntries(Object.entries(keys).map(([k, check]) => [k.replace("!", ""), check]));
	return [
		...Object.keys(keys).filter((k) => k.endsWith("!") && !(k.slice(0, -1) in entry)).map((k) => `no ${k}`),
		...Object.keys(entry).filter((k) => !known[k]?.(entry[k])).map((k) => `bad ${k}: ${JSON.stringify(entry[k])}`),
	];
}

const id: Check = (v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(asString(v));
const dice: Check = (v) => /^\d+d\d+$/.test(asString(v));
const damageKeys: Shape = {
	"dice!": (v) => Array.isArray(v) && v.every(dice),
	flat: number,
	stat: oneOf("fue", "des", "vol"),
	blast: flag,
	ignoresArmor: flag,
};
const damage: Check = (v) => shape(damageKeys)(v) && ((v as Damage).dice.length > 0 || "flat" in (v as Damage));
const armor = shape({ "value!": number, bonus: flag });
const uses = shape({ "count!": number, "unit!": oneOf("use", "charge") });
const quality = listOf(oneOf("petty", "bulky", "relic", "slow"));

const gearStats: Shape = { damage, armor, uses, quality, extraSlots: number };
const gearItem: Check = (v) =>
	shape({ "gold!": dice })(v) || shape({ id, "name!": text, ...gearStats, note: text, fromTable: flag })(v);

const amount: Check = (v) => /^(\d+|\d+d\d+)$/.test(asString(v));
const grant: Shape = { gear: listOf(gearItem), gold: amount, hp: amount, rolls: listOf(oneOf("bond", "omen")) };
const row = shape({ name: text, "text!": text, ...grant });
const table = shape({ "question!": text, "rows!": (v) => listOf(row)(v) && (v as unknown[]).length === 6 });

const common: Shape = { "id!": id, "name!": text, description: text, aliases: listOf(text) };
const described: Shape = { ...common, "description!": text };
const stats: Shape = { "fue!": number, "des!": number, "vol!": number, "pg!": number, armor: number };
const SHAPES: Record<(typeof DATA_TYPES)[number], Shape> = {
	object: { ...common, ...gearStats, cost: text, recharge: text },
	skill: described,
	spell: { ...described, "cost!": text },
	npc: described,
	monster: {
		...described,
		...stats,
		attacks: listOf(shape({ "name!": text, or: flag, ...damageKeys })),
		detachment: flag,
		abilities: listOf(text),
	},
	background: {
		...described,
		...grant,
		"names!": (v) => listOf(text)(v) && new Set(v as string[]).size === 10,
		"gear!": listOf(gearItem),
		"tables!": (v) => listOf(table)(v) && (v as unknown[]).length === 2,
	},
	hireling: { ...common, ...stats, "cost!": text, "role!": text, "gear!": listOf(gearItem) },
	bond: { ...described, ...grant },
	omen: described,
};

test("every entry has the shape of its type", () => {
	const errors: string[] = [];
	for (const lang of LANGUAGES) {
		for (const t of DATA_TYPES) {
			for (const raw of BUILTIN_CATALOGS[lang][t]) {
				errors.push(...shapeErrors(raw, SHAPES[t]).map((e) => `${lang} ${t} ${raw.id}: ${e}`));
			}
		}
	}
	assert.deepEqual(errors, []);
});

test("there are ten options for each trait", () => {
	const keys = Object.keys(BUILTIN_TRAITS.en);
	for (const lang of LANGUAGES) {
		assert.deepEqual(Object.keys(BUILTIN_TRAITS[lang]), keys);
		for (const list of Object.values(BUILTIN_TRAITS[lang])) assert.equal(new Set(list.filter(text)).size, 10);
	}
});

/* Ids and names */

test("ids are unique, and a name means the same entry in both languages", () => {
	const errors: string[] = [];
	for (const t of DATA_TYPES) {
		const idOfName = new Map<string, string>();
		for (const lang of LANGUAGES) {
			const seen = new Set<string>();
			for (const raw of BUILTIN_CATALOGS[lang][t]) {
				for (const key of new Set([`id ${raw.id}`, ...[raw.name, ...(raw.aliases ?? [])].map(normalize)])) {
					if (seen.has(key)) errors.push(`${lang} ${t}: "${key}" is repeated`);
					seen.add(key);
				}
				for (const n of [raw.name, ...(raw.aliases ?? [])].map(normalize)) {
					if ((idOfName.get(n) ?? raw.id) !== raw.id) errors.push(`${t}: "${n}" is both ${raw.id} and ${idOfName.get(n)}`);
					idOfName.set(n, raw.id);
				}
			}
		}
	}
	assert.deepEqual(errors, []);
});

/* Same stats in both languages */

// Differences the data had already, kept until someone decides on them.
// type/id → fields that differ.
const known = (field: string, type: string, ids: string) => ids.split(" ").map((i): [string, string[]] => [`${type}/${i}`, [field]]);
const KNOWN_DIFFERENCES: Record<string, string[]> = Object.fromEntries<string[]>([
	// English relics without the "bulky" or "petty" they have in the SRD.
	...known("quality", "object", "moth-mirror tupshead-crown"),
	...known(
		"quality",
		"object",
		"coin-of-the-father gate-chalk obliteration-scroll ring-of-the-snake stonewax-gum veilsilk-grip"
	),
	["object/homunculus-nail", ["quality", "uses"]],
	// Relic only in Spanish.
	...known("quality", "object", "blood-pail breeze-knot catring death-whistle gildfinger pain-band sun-stick sweetwhistle warble-whistle"),
	// Petty in one language only (the Vagrant's Veil is a relic in the other).
	...known("quality", "object", "crow-shaped-amulet everbloom-band pocket-leyfinder echo-leaf rabbits-foot vagrants-veil"),
	// Bulky only in Spanish.
	...known("quality", "object", "ghost-violin stage-mail"),
	...known("uses", "object", "greenwises-healing-potion stone-pine-bow"),
	...known("damage", "object", "alchemical-limb sling"),
	...known(
		"cost",
		"object",
		"animal-feed medical-healing murderous-truffle private-room-and-board rations room-and-board stable-and-feed"
	),
	...known("cost", "hireling", "lockpick"),
	// The Spanish Troll has claw 1d8 and club 1d10.
	...known("attacks", "monster", "troll"),
	...known("abilities", "monster", "hooded-men night-cat zombie"),
	// Spanish: no damage for the bonesaw, no Trick Playing Cards.
	...known("gear", "background", "barber-surgeon mountebank"),
	// Spanish: no second bond for the Fieldwarden, and 1d6 gold instead of 10 for the Rill Runner's performances.
	...known("rolls", "background", "fieldwarden"),
	...known("tables", "background", "rill-runner"),
]);

const numbers = (v: unknown) => asString(v).match(/\d+/g) ?? [];

/** What an entry says without words, so it has to be equal in both languages. */
function neutral(raw: BuiltinRaw): Record<string, unknown> {
	const out: Record<string, unknown> = { ...raw, cost: numbers(raw.cost), recharge: "recharge" in raw };
	if (raw.quality) out.quality = [...(raw.quality as string[])].sort();
	if (raw.attacks) out.attacks = (raw.attacks as Attack[]).map(({ name: _, ...attack }) => attack);
	if (raw.abilities) out.abilities = (raw.abilities as string[]).length;
	const gear = (list: unknown) => (list as GearItem[]).map(({ name: _n, note: _o, ...item }) => item);
	if (raw.gear) out.gear = gear(raw.gear);
	if (raw.tables) {
		out.tables = (raw.tables as BackgroundTable[]).map((t) =>
			t.rows.map((r) => ({ ...r, name: undefined, text: undefined, gear: gear(r.gear ?? []) }))
		);
	}
	for (const k of ["name", "description", "aliases", "role", "names"]) delete out[k];
	return out;
}

test("both languages have the same stats, except the known differences", () => {
	const found: Record<string, string[]> = {};
	for (const t of DATA_TYPES) {
		const spanish = new Map(BUILTIN_CATALOGS.es[t].map((raw) => [raw.id, neutral(raw)]));
		for (const raw of BUILTIN_CATALOGS.en[t]) {
			const es = spanish.get(raw.id);
			if (!es) continue;
			const en = neutral(raw);
			const keys = [...new Set([...Object.keys(en), ...Object.keys(es)])];
			const different = keys.filter((k) => JSON.stringify(en[k]) !== JSON.stringify(es[k]));
			if (different.length > 0) found[`${t}/${raw.id}`] = different.sort();
		}
	}
	assert.deepEqual(found, KNOWN_DIFFERENCES);
});

/* Dice */

test("structured damage gives the same dice once written as text", () => {
	const formulas = (s: string) => splitDiceText(s).flatMap((d) => d.formulas);
	const expected = (d: Damage) => (d.dice.length > 0 ? [d.dice.join("+")] : []);
	for (const lang of LANGUAGES) {
		const s = getStrings(lang);
		for (const raw of BUILTIN_CATALOGS[lang].object) {
			if (raw.damage) assert.deepEqual(formulas(damageText(raw.damage, s)), expected(raw.damage as Damage), raw.id);
		}
		for (const raw of BUILTIN_CATALOGS[lang].monster) {
			const attacks = (raw.attacks ?? []) as Attack[];
			assert.deepEqual(attackTexts(attacks, s).flatMap(formulas), attacks.flatMap(expected), raw.id);
		}
	}
});
