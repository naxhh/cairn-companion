import type { CairnType } from "./types";
import type { CairnStrings } from "./i18n";
import { asString } from "./utils";
import { armorText, attackTexts, damageText, gearTexts, qualityTexts, usesText } from "./values";

export interface FieldDef {
	key: string;
	label: string;
	format?: (v: unknown) => string | string[]; // structured value → text
	bullets?: boolean; // one line per item
}

/** The value as text, ready to show. */
export function fieldText(f: FieldDef, v: unknown): string | string[] {
	if (f.format) return f.format(v);
	return Array.isArray(v) ? v.map((x) => asString(x)) : asString(v);
}

export function isEmptyValue(v: unknown): boolean {
	return v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0);
}

export function fieldDefsFor(s: CairnStrings): Record<CairnType, FieldDef[]> {
	return {
		object: [
			{ key: "damage", label: s.fields.object.damage, format: (v) => damageText(v, s) },
			{ key: "armor", label: s.fields.object.armor, format: armorText },
			{ key: "cost", label: s.fields.object.cost },
			{ key: "slot", label: s.fields.object.slot },
			{ key: "quality", label: s.fields.object.quality, format: (v) => qualityTexts(v, s) },
			{ key: "extraSlots", label: s.fields.object.extraSlots, format: (v) => `+${asString(v)}` },
			{ key: "uses", label: s.fields.object.uses, format: (v) => usesText(v, s) },
			{ key: "recharge", label: s.fields.object.recharge },
		],
		skill: [{ key: "category", label: s.fields.skill.category }],
		spell: [{ key: "cost", label: s.fields.spell.cost }],
		npc: [
			{ key: "role", label: s.fields.npc.role },
			{ key: "location", label: s.fields.npc.location },
			{ key: "fue", label: s.fields.npc.fue },
			{ key: "des", label: s.fields.npc.des },
			{ key: "vol", label: s.fields.npc.vol },
			{ key: "pg", label: s.fields.npc.pg },
			{ key: "armor", label: s.fields.npc.armor },
			{ key: "attitude", label: s.fields.npc.attitude },
		],
		monster: [
			{ key: "fue", label: s.fields.monster.fue },
			{ key: "des", label: s.fields.monster.des },
			{ key: "vol", label: s.fields.monster.vol },
			{ key: "pg", label: s.fields.monster.pg },
			{ key: "armor", label: s.fields.monster.armor },
			{ key: "attacks", label: s.fields.monster.attacks, format: (v) => attackTexts(v, s), bullets: true },
			{ key: "moral", label: s.fields.monster.moral },
			{ key: "detachment", label: s.fields.monster.detachment, format: () => s.values.yes },
			{ key: "abilities", label: s.fields.monster.abilities },
		],
		background: [
			{ key: "names", label: s.fields.background.names },
			{ key: "gear", label: s.fields.background.gear, format: (v) => gearTexts(v, s), bullets: true },
		],
		hireling: [
			{ key: "cost", label: s.fields.hireling.cost },
			{ key: "role", label: s.fields.hireling.role },
			{ key: "fue", label: s.fields.npc.fue },
			{ key: "des", label: s.fields.npc.des },
			{ key: "vol", label: s.fields.npc.vol },
			{ key: "pg", label: s.fields.npc.pg },
			{ key: "armor", label: s.fields.npc.armor },
			{ key: "gear", label: s.fields.hireling.gear, format: (v) => gearTexts(v, s), bullets: true },
		],
		bond: [],
		omen: [],
		character: [],
	};
}
