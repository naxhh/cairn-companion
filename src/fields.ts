import type { CairnType } from "./types";
import type { CairnStrings } from "./i18n";

export interface FieldDef {
	key: string;
	label: string;
	format?: (v: unknown) => string;
}

function joinArr(v: unknown): string {
	return Array.isArray(v) ? v.join(", ") : String(v);
}

export function fieldDefsFor(s: CairnStrings): Record<CairnType, FieldDef[]> {
	return {
		object: [
			{ key: "damage", label: s.fields.object.damage },
			{ key: "armor", label: s.fields.object.armor },
			{ key: "cost", label: s.fields.object.cost },
			{ key: "slot", label: s.fields.object.slot },
			{ key: "quality", label: s.fields.object.quality, format: joinArr },
			{ key: "uses", label: s.fields.object.uses },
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
			{ key: "attacks", label: s.fields.monster.attacks, format: joinArr },
			{ key: "moral", label: s.fields.monster.moral },
			{ key: "abilities", label: s.fields.monster.abilities, format: joinArr },
		],
		background: [{ key: "gear", label: s.fields.background.gear, format: joinArr }],
		hireling: [
			{ key: "cost", label: s.fields.hireling.cost },
			{ key: "role", label: s.fields.hireling.role },
		],
		bond: [],
		omen: [],
		character: [],
	};
}
