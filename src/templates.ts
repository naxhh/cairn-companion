import type { CairnType } from "./types";
import type { CairnStrings } from "./i18n";
import { yamlString } from "./utils";

export function cairnBodyBlock(type: CairnType, name: string): string {
	return ["```cairn", `type: ${type}`, `name: ${yamlString(name)}`, "```"].join("\n");
}

function simpleTemplate(type: CairnType, extraFields: string, s: CairnStrings): (name: string) => string {
	return (n: string) =>
		`---\ncairn_type: ${type}\nname: ${yamlString(n)}\n${extraFields}---\n\n# ${n}\n\n${cairnBodyBlock(
			type,
			n
		)}\n\n${s.templates.descriptionPlaceholder(n)}\n`;
}

export function templatesFor(s: CairnStrings): Record<CairnType, (name: string) => string> {
	return {
		object: simpleTemplate(
			"object",
			'damage: ""\narmor: ""\ncost: ""\nslot: ""\nquality: []\nuses: ""\nrecharge: ""\n',
			s
		),
		skill: simpleTemplate("skill", 'category: ""\n', s),
		spell: simpleTemplate("spell", 'cost: ""\n', s),
		npc: simpleTemplate(
			"npc",
			'role: ""\nlocation: ""\nfue: ""\ndes: ""\nvol: ""\npg: ""\narmor: ""\nattitude: ""\n',
			s
		),
		monster: simpleTemplate(
			"monster",
			'fue: ""\ndes: ""\nvol: ""\npg: ""\narmor: ""\nattacks: []\nmoral: ""\nabilities: []\n',
			s
		),
		background: simpleTemplate("background", "gear: []\n", s),
		hireling: simpleTemplate("hireling", 'cost: ""\nrole: ""\nfue: ""\ndes: ""\nvol: ""\npg: ""\narmor: ""\ngear: []\n', s),
		bond: simpleTemplate("bond", "", s),
		omen: simpleTemplate("omen", "", s),
		character: (n) =>
			[
				"---",
				"cairn_type: character",
				`name: ${yamlString(n)}`,
				'player: ""',
				'background: ""',
				'fue: ""',
				'fue_max: ""',
				'des: ""',
				'des_max: ""',
				'vol: ""',
				'vol_max: ""',
				'pg: ""',
				'pg_max: ""',
				'armor: ""',
				"fatigue: 0",
				"deprived: false",
				"critical: false",
				'gold: ""',
				'age: ""',
				"inventory: []",
				"insignificant: []",
				'notes: ""',
				'mode: "all"',
				"---",
				"",
				`# ${n}`,
				"",
				cairnBodyBlock("character", n),
				"",
				s.templates.characterBodyPlaceholder,
				"",
			].join("\n"),
	};
}
