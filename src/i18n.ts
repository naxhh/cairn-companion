import type { CairnType } from "./types";
import type { Language } from "./settings";
import type { DamageResult } from "./rules";
import type { TraitKey } from "./data";
import type { Quality } from "./values";

export interface CairnStrings {
	types: Record<CairnType, string>;
	createLabels: Record<CairnType, string>;

	fields: {
		object: {
			damage: string;
			armor: string;
			cost: string;
			slot: string;
			quality: string;
			extraSlots: string;
			uses: string;
			recharge: string;
		};
		skill: { category: string };
		spell: { cost: string };
		npc: {
			role: string;
			location: string;
			fue: string;
			des: string;
			vol: string;
			pg: string;
			armor: string;
			attitude: string;
		};
		monster: {
			fue: string;
			des: string;
			vol: string;
			pg: string;
			armor: string;
			attacks: string;
			moral: string;
			detachment: string;
			abilities: string;
		};
		background: { names: string; gear: string };
		hireling: { cost: string; role: string; gear: string };
	};

	// Words for the catalog's language-neutral values, see values.ts.
	values: {
		quality: Record<Quality, string>;
		blast: string;
		ignoresArmor: string;
		toStat: (stat: string) => string;
		or: string;
		use: (n: number) => string;
		charge: (n: number) => string;
		slots: (n: number) => string;
		armor: (value: string) => string;
		gold: (amount: string) => string;
		yes: string;
	};

	templates: {
		descriptionPlaceholder: (name: string) => string;
		characterBodyPlaceholder: string;
	};

	card: {
		missingName: (type: string) => string;
		builtinBadge: string;
		notFound: (name: string, typeLabel: string) => string;
		createNoteBtn: string;
		createCopyBtn: string;
		sessionNotesLabel: string;
	};

	tooltip: {
		notFound: string;
		clickToOpen: string;
		clickToPreview: string;
	};

	errors: {
		invalidYaml: string;
		missingType: string;
		missingName: string;
		unknownType: (rawType: string, validList: string) => string;
		expectedFormatHint: string;
		unknownBlockError: string;
	};

	sheet: {
		hp: string;
		fue: string;
		des: string;
		vol: string;
		save: string;
		saveOf: (label: string) => string;
		applyDamage: string;
		damagePlaceholder: string;
		rest: string;
		armor: string;
		armorFromItems: (armor: number) => string;
		fatigue: string;
		addFatigue: string;
		removeFatigue: string;
		deprived: string;
		critical: string;
		criticalWarning: string;
		deprivedNoRest: string;
		fullInventory: (used: number, limit: number) => string;
		overloaded: (used: number, limit: number) => string;
		setHpToZero: string;
		gold: string;
		age: string;
		inventoryTitle: string;
		insignificantTitle: string;
		addObject: string;
		searchToAdd: (title: string) => string;
		noItemsYet: string;
		rollDamageAria: string;
		slotsSuffix: (used: number, limit: number) => string;
		spendUse: string;
		recoverUse: string;
		noSlotSuffix: (count: number) => string;
		notesLabel: string;
		small: { hp: string; armor: string };
		scarsWarning: (pgLost: number) => string;
		damageNeedsStats: string;
		damageSummary: (damage: number, r: DamageResult) => string;
		criticalSave: string;
		death: string;
	};

	dice: {
		advantageAria: string;
		disadvantageAria: string;
		advantageSuffix: string;
		disadvantageSuffix: string;
		rollAria: (formula: string) => string;
		success: string;
		fail: string;
	};

	guardianTools: {
		panelTitle: string;
		fateDie: string;
		fateFavorable: string;
		fateUnfavorable: string;
		reaction: string;
		reactionLabels: {
			hostile: string;
			cautious: string;
			curious: string;
			friendly: string;
			helpful: string;
		};
		weatherLabel: string;
		seasons: { spring: string; summer: string; fall: string; winter: string };
		weatherStates: {
			pleasant: string;
			normal: string;
			unpleasant: string;
			harsh: string;
			extreme: string;
		};
		extremeNote: string;
		eventsLabel: string;
		dungeonEventsButton: string;
		wildernessEventsButton: string;
		utilityBadge: string;
	};

	modals: {
		insertReferenceTypePrompt: string;
		insertReferenceSearchPrompt: (typeLabel: string) => string;
		toolsOptionLabel: string;
		newCharacterPrompt: string;
		createButton: string;
		randomEntryTypePrompt: string;
		noEntriesOfType: (typeLabel: string) => string;
		rerollButton: string;
		insertIntoDocButton: string;
		noActiveEditor: string;
		insertedNotice: (name: string) => string;
	};

	newCharacter: {
		title: string;
		reroll: string;
		name: string;
		nameNeeded: string;
		exists: (name: string) => string;
		attributes: string;
		noSwap: string;
		swap: (one: string, other: string) => string;
		youngest: string;
		youngestDesc: string;
		traitsTitle: string;
		traits: Record<TraitKey, string>;
		secretOmen: string;
	};

	settings: {
		languageName: string;
		languageDesc: string;
		languageEs: string;
		languageEn: string;
		defaultFolderName: string;
		defaultFolderDesc: string;
		autoLinkName: string;
		autoLinkDesc: string;
		minLengthName: string;
		minLengthDesc: string;
		autoReindexName: string;
		autoReindexDesc: string;
		reindexNowName: string;
		reindexButton: string;
		reindexNotice: (n: number) => string;
		reloadDataName: string;
		reloadDataDesc: string;
		reloadButton: string;
		reloadNotice: (n: number) => string;
		createSamplesName: string;
		createSamplesDesc: string;
		createSamplesButton: string;
		createSamplesNotice: string;
		diceRollerName: string;
		diceRollerFound: string;
		diceRollerNotFound: string;
		graphicalDiceName: string;
		graphicalDiceDesc: string;
		usageHeading: string;
		usageIntro: string;
		usageExtraFields: string;
		usageCommands: string;
	};

	commands: {
		reindex: string;
		insertReference: string;
		randomEntry: string;
		guardianTools: string;
		newCharacter: string;
		rollCharacter: string;
	};

	notices: {
		noteCreateFailed: (err: string) => string;
		copyExists: string;
		copyCreateFailed: (err: string) => string;
	};
}

export const es: CairnStrings = {
	types: {
		object: "Objeto",
		skill: "Rasgo / Habilidad",
		spell: "Hechizo",
		npc: "PNJ",
		monster: "Monstruo",
		background: "Trasfondo",
		hireling: "Seguidor",
		bond: "Vínculo",
		omen: "Presagio",
		character: "Personaje",
	},

	createLabels: {
		object: "Nuevo objeto",
		skill: "Nuevo rasgo o habilidad",
		spell: "Nuevo hechizo",
		npc: "Nuevo PNJ",
		monster: "Nuevo monstruo",
		background: "Nuevo trasfondo",
		hireling: "Nuevo seguidor",
		bond: "Nuevo vínculo",
		omen: "Nuevo presagio",
		character: "Nueva ficha de personaje",
	},

	fields: {
		object: {
			damage: "Daño",
			armor: "Armadura",
			cost: "Coste",
			slot: "Espacio",
			quality: "Cualidad",
			extraSlots: "Espacios extra",
			uses: "Usos",
			recharge: "Recarga",
		},
		skill: { category: "Categoría" },
		spell: { cost: "Coste" },
		npc: {
			role: "Rol",
			location: "Ubicación",
			fue: "FUE",
			des: "DES",
			vol: "VOL",
			pg: "PG",
			armor: "Armadura",
			attitude: "Actitud",
		},
		monster: {
			fue: "FUE",
			des: "DES",
			vol: "VOL",
			pg: "PG",
			armor: "Armadura",
			attacks: "Ataques",
			moral: "Moral",
			detachment: "Destacamento",
			abilities: "Habilidades",
		},
		background: { names: "Nombres", gear: "Equipo inicial" },
		hireling: { cost: "Coste por día", role: "Especialidad", gear: "Equipo" },
	},

	values: {
		quality: { petty: "Insignificante", bulky: "Voluminoso", relic: "Reliquia", slow: "Lento" },
		blast: "estallido",
		ignoresArmor: "ignora la armadura",
		toStat: (stat) => `a ${stat}`,
		or: "o",
		use: (n) => `${n} uso${n === 1 ? "" : "s"}`,
		charge: (n) => `${n} carga${n === 1 ? "" : "s"}`,
		slots: (n) => `+${n} espacio${n === 1 ? "" : "s"}`,
		armor: (value) => `${value} de Armadura`,
		gold: (amount) => `${amount} monedas de oro`,
		yes: "Sí",
	},

	templates: {
		descriptionPlaceholder: (name) => `Descripción de **${name}**.`,
		characterBodyPlaceholder: "Trasfondo, vínculos, presagios y notas de campaña...",
	},

	card: {
		missingName: (type) => `⚠️ Falta el nombre en el bloque cairn (${type})`,
		builtinBadge: "incorporado",
		notFound: (name, typeLabel) => `No se encontró «${name}» (${typeLabel}) en el catálogo.`,
		createNoteBtn: "Crear nota",
		createCopyBtn: "✎ Crear copia editable en mi carpeta",
		sessionNotesLabel: "Notas de la partida: ",
	},

	tooltip: {
		notFound: "No encontrado en el catálogo.",
		clickToOpen: "Clic para abrir la nota",
		clickToPreview: "Clic para ver todos los detalles",
	},

	errors: {
		invalidYaml: "El contenido del bloque no es YAML válido.",
		missingType: 'Falta el campo obligatorio "type".',
		missingName: 'Falta el campo obligatorio "name".',
		unknownType: (rawType, validList) => `Tipo "${rawType}" desconocido. Usa uno de: ${validList}, tools.`,
		expectedFormatHint: 'Formato esperado:\ntype: <tipo>\nname: "<nombre>"',
		unknownBlockError: "Error desconocido en el bloque.",
	},

	sheet: {
		hp: "PG",
		fue: "FUE",
		des: "DES",
		vol: "VOL",
		save: "🎲 Salvación",
		saveOf: (label) => `Salvación de ${label}`,
		applyDamage: "Aplicar daño",
		damagePlaceholder: "daño",
		rest: "Descansar (recuperar PG)",
		armor: "Armadura",
		armorFromItems: (armor) => `(objetos: ${armor})`,
		fatigue: "Fatiga",
		addFatigue: "Añadir una Fatiga",
		removeFatigue: "Quitar una Fatiga",
		deprived: "Exhausto",
		critical: "Daño Crítico",
		criticalWarning: "Daño Crítico: solo puede arrastrarse, y muere en una hora si nadie le presta ayuda.",
		deprivedNoRest: "Exhausto: no puede recuperar PG, atributos ni espacios de Fatiga.",
		fullInventory: (used, limit) => `Inventario lleno (${used}/${limit}): la PG se reduce a 0.`,
		overloaded: (used, limit) => `No caben ${used} espacios en ${limit}: hay que soltar algo.`,
		setHpToZero: "Poner PG a 0",
		gold: "Oro",
		age: "Edad",
		inventoryTitle: "Inventario",
		insignificantTitle: "Objetos insignificantes",
		addObject: "+ Añadir objeto",
		searchToAdd: (title) => `Buscar objeto para añadir a «${title}»…`,
		noItemsYet: "Sin objetos todavía.",
		rollDamageAria: "Tirar daño",
		slotsSuffix: (used, limit) => ` — ${used}/${limit} espacios`,
		spendUse: "Gastar un uso",
		recoverUse: "Recuperar un uso",
		noSlotSuffix: (count) => (count > 0 ? ` — ${count} línea${count === 1 ? "" : "s"}, no ocupan espacio` : ""),
		notesLabel: "Notas rápidas",
		small: { hp: "PG", armor: "Armadura" },
		scarsWarning: (pgLost) => `PG a 0 (perdiste ${pgLost}) — `,
		damageNeedsStats: "Rellena PG y FUE antes de aplicar daño.",
		damageSummary: (damage, r) =>
			`Daño ${damage} − ${r.absorbed} de armadura = ${damage - r.absorbed}. PG −${r.hpLost} (quedan ${r.hp})` +
			(r.strLost > 0 ? `, FUE −${r.strLost} (quedan ${r.str})` : ""),
		criticalSave: "Haz una salvación de FUE para evitar el daño crítico:",
		death: "☠️ FUE a 0: el personaje muere.",
	},

	dice: {
		advantageAria: "Tirar con Ventaja (1d12)",
		disadvantageAria: "Tirar con Desventaja (1d4)",
		advantageSuffix: "(Ventaja)",
		disadvantageSuffix: "(Desventaja)",
		rollAria: (formula) => `Tirar ${formula}`,
		success: "✅ Éxito",
		fail: "❌ Fallo",
	},

	guardianTools: {
		panelTitle: "Herramientas del Guardián",
		fateDie: "🎲 Dado del Destino",
		fateFavorable: "Favorece a los PJ",
		fateUnfavorable: "Mala suerte para los PJ",
		reaction: "🎲 Reacción de PNJ",
		reactionLabels: {
			hostile: "Hostil",
			cautious: "Cauteloso",
			curious: "Curioso",
			friendly: "Amable",
			helpful: "Servicial",
		},
		weatherLabel: "Clima",
		seasons: { spring: "Primavera", summer: "Verano", fall: "Otoño", winter: "Invierno" },
		weatherStates: {
			pleasant: "Agradable",
			normal: "Normal",
			unpleasant: "Desagradable",
			harsh: "Inclemente",
			extreme: "Extremo",
		},
		extremeNote: " (si sale Extremo dos veces seguidas, se vuelve Catastrófico)",
		eventsLabel: "Eventos",
		dungeonEventsButton: "🎲 En la Mazmorra",
		wildernessEventsButton: "🎲 En Entornos Salvajes",
		utilityBadge: "Utilidad",
	},

	modals: {
		insertReferenceTypePrompt: "¿Qué tipo de entrada quieres insertar?",
		insertReferenceSearchPrompt: (typeLabel) => `Buscar ${typeLabel.toLowerCase()}…`,
		toolsOptionLabel: "🧰 Herramientas del Guardián",
		newCharacterPrompt: "Nombre del personaje",
		createButton: "Crear",
		randomEntryTypePrompt: "¿Entrada aleatoria de qué tipo?",
		noEntriesOfType: (typeLabel) => `No hay entradas de tipo "${typeLabel}" todavía.`,
		rerollButton: "🎲 Otra entrada de este tipo",
		insertIntoDocButton: "📋 Insertar en el documento",
		noActiveEditor: "Abre una nota en modo edición para poder insertar aquí.",
		insertedNotice: (name) => `Insertado: ${name}`,
	},

	newCharacter: {
		title: "Crear personaje",
		reroll: "Al azar",
		name: "Nombre",
		nameNeeded: "Escribe un nombre para el personaje.",
		exists: (name) => `Ya hay un personaje llamado «${name}».`,
		attributes: "Características",
		noSwap: "Sin intercambiar",
		swap: (one, other) => `Intercambiar ${one} y ${other}`,
		youngest: "Es el personaje más joven",
		youngestDesc: "Solo el personaje más joven del grupo tira en la tabla de Presagios.",
		traitsTitle: "Rasgos",
		traits: {
			physique: "Físico",
			skin: "Piel",
			hair: "Cabello",
			face: "Rostro",
			speech: "Voz",
			clothing: "Vestimenta",
			virtue: "Virtud",
			vice: "Defecto",
		},
		secretOmen: "Presagio (en secreto)",
	},

	settings: {
		languageName: "Idioma de los datos incorporados",
		languageDesc:
			"Objetos, hechizos, monstruos y trasfondos oficiales vienen empaquetados con el plugin. " +
			"Elige el idioma; si un idioma todavía no tiene datos, se usa Español como reserva.",
		languageEs: "Español",
		languageEn: "English",
		defaultFolderName: "Carpeta por defecto",
		defaultFolderDesc: "Dónde se crean las notas nuevas cuando usas el plugin, sea cual sea su tipo.",
		autoLinkName: "Detectar menciones automáticamente",
		autoLinkDesc:
			"Cuando escribes el nombre de una entrada del catálogo en texto normal (fuera de un bloque " +
			"cairn), se convierte en un enlace: al pasar el ratón se ve una ficha resumida, y al hacer " +
			"clic se abre o previsualiza. Solo funciona en vista de lectura, no mientras editas.",
		minLengthName: "Longitud mínima para palabras sueltas",
		minLengthDesc:
			"Para evitar convertir palabras comunes en enlaces (p. ej. «Red» o «Vara»), los nombres de una " +
			"sola palabra solo se detectan a partir de esta longitud. Los nombres de varias palabras " +
			"(p. ej. «Espada larga») siempre se detectan enteros.",
		autoReindexName: "Reindexar automáticamente",
		autoReindexDesc: "Actualiza el índice cuando creas, editas o borras notas.",
		reindexNowName: "Reindexar ahora",
		reindexButton: "Reindexar",
		reindexNotice: (n) => `Reindexado: ${n} entradas.`,
		reloadDataName: "Recargar datos incorporados",
		reloadDataDesc: "Vuelve a leer los archivos JSON del plugin (útil si los editaste o añadiste un idioma nuevo).",
		reloadButton: "Recargar",
		reloadNotice: (n) => `Datos recargados: ${n} entradas.`,
		createSamplesName: "Crear ejemplos personalizados",
		createSamplesDesc:
			"Añade una nota de ejemplo por tipo en tus carpetas (incluida una ficha de personaje ya rellena) " +
			"y una nota «cairn-ejemplos/Ejemplos de uso» con todos los bloques.",
		createSamplesButton: "Crear ejemplos",
		createSamplesNotice: "Ejemplos creados.",
		diceRollerName: "Plugin de dados",
		diceRollerFound: "✅ «Dice Roller» detectado: los botones 🎲 lo usarán para tirar.",
		diceRollerNotFound: "No se detectó el plugin «Dice Roller». Los botones 🎲 usarán un generador interno propio.",
		graphicalDiceName: "Dados 3D animados",
		graphicalDiceDesc: "Al tirar, muestra los dados animados de «Dice Roller» en vez de solo el resultado. Requiere que el plugin «Dice Roller» esté instalado.",
		usageHeading: "Cómo usar el plugin",
		usageIntro:
			"Utiliza el bloque de código cairn para referenciar entradas.",
		usageExtraFields:
			"Cualquier campo extra dentro del bloque, aparte de type y name, se muestra como «Notas de la " +
			"partida» sin modificar la ficha original.",
		usageCommands:
			"Utiliza los comandos (ctrl+p) buscando «Cairn» para crear nuevas entradas, insertar referencias, abrir herramientas del Guardián o generar una entrada aleatoria.",
	},

	commands: {
		reindex: "Reindexar entradas de Cairn",
		insertReference: "Insertar referencia de Cairn",
		randomEntry: "Entrada aleatoria",
		guardianTools: "Herramientas del Guardián (Destino, Reacción, Clima, Eventos)",
		newCharacter: "Nueva ficha de personaje",
		rollCharacter: "Crear personaje con tiradas",
	},

	notices: {
		noteCreateFailed: (err) => `No se pudo crear la nota: ${err}`,
		copyExists: "Ya existe una copia en tu carpeta; abriéndola.",
		copyCreateFailed: (err) => `No se pudo crear la copia: ${err}`,
	},
};

export const en: CairnStrings = {
	types: {
		object: "Object",
		skill: "Trait / Skill",
		spell: "Spell",
		npc: "NPC",
		monster: "Monster",
		background: "Background",
		hireling: "Hireling",
		bond: "Bond",
		omen: "Omen",
		character: "Character",
	},

	createLabels: {
		object: "New object",
		skill: "New trait or skill",
		spell: "New spell",
		npc: "New NPC",
		monster: "New monster",
		background: "New background",
		hireling: "New hireling",
		bond: "New bond",
		omen: "New omen",
		character: "New character sheet",
	},

	fields: {
		object: {
			damage: "Damage",
			armor: "Armor",
			cost: "Cost",
			slot: "Slot",
			quality: "Quality",
			extraSlots: "Extra slots",
			uses: "Uses",
			recharge: "Recharge",
		},
		skill: { category: "Category" },
		spell: { cost: "Cost" },
		npc: {
			role: "Role",
			location: "Location",
			fue: "STR",
			des: "DEX",
			vol: "WIL",
			pg: "HP",
			armor: "Armor",
			attitude: "Attitude",
		},
		monster: {
			fue: "STR",
			des: "DEX",
			vol: "WIL",
			pg: "HP",
			armor: "Armor",
			attacks: "Attacks",
			moral: "Morale",
			detachment: "Detachment",
			abilities: "Abilities",
		},
		background: { names: "Names", gear: "Starting gear" },
		hireling: { cost: "Cost per day", role: "Specialty", gear: "Gear" },
	},

	values: {
		quality: { petty: "Petty", bulky: "Bulky", relic: "Relic", slow: "Slow" },
		blast: "blast",
		ignoresArmor: "ignores armor",
		toStat: (stat) => `to ${stat}`,
		or: "or",
		use: (n) => `${n} use${n === 1 ? "" : "s"}`,
		charge: (n) => `${n} charge${n === 1 ? "" : "s"}`,
		slots: (n) => `+${n} slot${n === 1 ? "" : "s"}`,
		armor: (value) => `${value} Armor`,
		gold: (amount) => `${amount} Gold Pieces`,
		yes: "Yes",
	},

	templates: {
		descriptionPlaceholder: (name) => `Description of **${name}**.`,
		characterBodyPlaceholder: "Background, bonds, omens, and campaign notes...",
	},

	card: {
		missingName: (type) => `⚠️ Missing name in the cairn block (${type})`,
		builtinBadge: "built-in",
		notFound: (name, typeLabel) => `Couldn't find "${name}" (${typeLabel}) in the catalog.`,
		createNoteBtn: "Create note",
		createCopyBtn: "✎ Create an editable copy in my folder",
		sessionNotesLabel: "Session notes: ",
	},

	tooltip: {
		notFound: "Not found in the catalog.",
		clickToOpen: "Click to open the note",
		clickToPreview: "Click to see full details",
	},

	errors: {
		invalidYaml: "The block's content isn't valid YAML.",
		missingType: 'Missing required field "type".',
		missingName: 'Missing required field "name".',
		unknownType: (rawType, validList) => `Unknown type "${rawType}". Use one of: ${validList}, tools.`,
		expectedFormatHint: 'Expected format:\ntype: <type>\nname: "<name>"',
		unknownBlockError: "Unknown error in the block.",
	},

	sheet: {
		hp: "HP",
		fue: "STR",
		des: "DEX",
		vol: "WIL",
		save: "🎲 Save",
		saveOf: (label) => `${label} Save`,
		applyDamage: "Apply damage",
		damagePlaceholder: "damage",
		rest: "Rest (restore HP)",
		armor: "Armor",
		armorFromItems: (armor) => `(items: ${armor})`,
		fatigue: "Fatigue",
		addFatigue: "Add a Fatigue",
		removeFatigue: "Remove a Fatigue",
		deprived: "Deprived",
		critical: "Critical damage",
		criticalWarning: "Critical damage: can only crawl, and dies within the hour without aid.",
		deprivedNoRest: "Deprived: can't recover HP, attributes or slots taken by Fatigue.",
		fullInventory: (used, limit) => `Full inventory (${used}/${limit}): HP is reduced to 0.`,
		overloaded: (used, limit) => `${used} slots don't fit in ${limit}: something has to be dropped.`,
		setHpToZero: "Set HP to 0",
		gold: "Gold",
		age: "Age",
		inventoryTitle: "Inventory",
		insignificantTitle: "Trivial items",
		addObject: "+ Add object",
		searchToAdd: (title) => `Search for an object to add to "${title}"…`,
		noItemsYet: "No items yet.",
		rollDamageAria: "Roll damage",
		slotsSuffix: (used, limit) => ` — ${used}/${limit} slots`,
		spendUse: "Spend a use",
		recoverUse: "Recover a use",
		noSlotSuffix: (count) => (count > 0 ? ` — ${count} line${count === 1 ? "" : "s"}, take up no space` : ""),
		notesLabel: "Quick notes",
		small: { hp: "HP", armor: "Armor" },
		scarsWarning: (pgLost) => `HP hit 0 (lost ${pgLost}) — `,
		damageNeedsStats: "Fill in HP and STR before applying damage.",
		damageSummary: (damage, r) =>
			`${damage} damage − ${r.absorbed} armor = ${damage - r.absorbed}. HP −${r.hpLost} (${r.hp} left)` +
			(r.strLost > 0 ? `, STR −${r.strLost} (${r.str} left)` : ""),
		criticalSave: "Make a STR save to avoid critical damage:",
		death: "☠️ STR is 0: the character dies.",
	},

	dice: {
		advantageAria: "Roll with Advantage (1d12)",
		disadvantageAria: "Roll with Disadvantage (1d4)",
		advantageSuffix: "(Advantage)",
		disadvantageSuffix: "(Disadvantage)",
		rollAria: (formula) => `Roll ${formula}`,
		success: "✅ Success",
		fail: "❌ Failure",
	},

	guardianTools: {
		panelTitle: "Warden Tools",
		fateDie: "🎲 Fate Die",
		fateFavorable: "Favors the PCs",
		fateUnfavorable: "Bad luck for the PCs",
		reaction: "🎲 NPC Reaction",
		reactionLabels: {
			hostile: "Hostile",
			cautious: "Cautious",
			curious: "Curious",
			friendly: "Friendly",
			helpful: "Helpful",
		},
		weatherLabel: "Weather",
		seasons: { spring: "Spring", summer: "Summer", fall: "Fall", winter: "Winter" },
		weatherStates: {
			pleasant: "Pleasant",
			normal: "Normal",
			unpleasant: "Unpleasant",
			harsh: "Harsh",
			extreme: "Extreme",
		},
		extremeNote: " (two Extreme results in a row turns it Catastrophic)",
		eventsLabel: "Events",
		dungeonEventsButton: "🎲 In the Dungeon",
		wildernessEventsButton: "🎲 In the Wilderness",
		utilityBadge: "Utility",
	},

	modals: {
		insertReferenceTypePrompt: "Which type of entry do you want to insert?",
		insertReferenceSearchPrompt: (typeLabel) => `Search ${typeLabel.toLowerCase()}…`,
		toolsOptionLabel: "🧰 Warden Tools",
		newCharacterPrompt: "Character name",
		createButton: "Create",
		randomEntryTypePrompt: "Random entry of which type?",
		noEntriesOfType: (typeLabel) => `There are no "${typeLabel}" entries yet.`,
		rerollButton: "🎲 Another entry of this type",
		insertIntoDocButton: "📋 Insert into document",
		noActiveEditor: "Open a note in edit mode to insert here.",
		insertedNotice: (name) => `Inserted: ${name}`,
	},

	newCharacter: {
		title: "Create a character",
		reroll: "Random",
		name: "Name",
		nameNeeded: "Write a name for the character.",
		exists: (name) => `There is already a character called "${name}".`,
		attributes: "Attributes",
		noSwap: "Don't swap",
		swap: (one, other) => `Swap ${one} and ${other}`,
		youngest: "This is the youngest character",
		youngestDesc: "Only the youngest character of the group rolls on the Omens table.",
		traitsTitle: "Traits",
		traits: {
			physique: "Physique",
			skin: "Skin",
			hair: "Hair",
			face: "Face",
			speech: "Speech",
			clothing: "Clothing",
			virtue: "Virtue",
			vice: "Vice",
		},
		secretOmen: "Omen (keep it private)",
	},

	settings: {
		languageName: "Built-in data language",
		languageDesc:
			"Official objects, spells, monsters, and backgrounds ship bundled with the plugin. " +
			"Pick a language; if a language doesn't have data yet, Spanish is used as a fallback.",
		languageEs: "Español",
		languageEn: "English",
		defaultFolderName: "Default folder",
		defaultFolderDesc: "Where new notes are created when you use the plugin, regardless of type.",
		autoLinkName: "Detect mentions automatically",
		autoLinkDesc:
			"When you type the name of a catalog entry in normal text (outside a cairn block), it turns " +
			"into a link: hovering shows a summary card, and clicking opens or previews it. Only works in " +
			"reading view, not while editing.",
		minLengthName: "Minimum length for single words",
		minLengthDesc:
			"To avoid turning common words into links (e.g. \"Net\" or \"Rod\"), single-word names are only " +
			"detected once they reach this length. Multi-word names (e.g. \"Long sword\") are always " +
			"detected in full.",
		autoReindexName: "Reindex automatically",
		autoReindexDesc: "Updates the index whenever you create, edit, or delete notes.",
		reindexNowName: "Reindex now",
		reindexButton: "Reindex",
		reindexNotice: (n) => `Reindexed: ${n} entries.`,
		reloadDataName: "Reload built-in data",
		reloadDataDesc: "Re-reads the plugin's JSON files (useful if you edited them or added a new language).",
		reloadButton: "Reload",
		reloadNotice: (n) => `Data reloaded: ${n} entries.`,
		createSamplesName: "Create custom examples",
		createSamplesDesc:
			"Adds one sample note per type in your folders (including an already-filled-in character sheet) " +
			"and a \"cairn-examples/Usage examples\" note with every block.",
		createSamplesButton: "Create examples",
		createSamplesNotice: "Examples created.",
		diceRollerName: "Dice plugin",
		diceRollerFound: "✅ \"Dice Roller\" detected: the 🎲 buttons will use it to roll.",
		diceRollerNotFound: "The \"Dice Roller\" plugin wasn't detected. The 🎲 buttons will use a built-in generator instead.",
		graphicalDiceName: "Animated 3D dice",
		graphicalDiceDesc: "When rolling, show \"Dice Roller\"'s animated dice instead of just the result. Requires the \"Dice Roller\" plugin to be installed.",
		usageHeading: "How to use the plugin",
		usageIntro:
			"Use the cairn code block to reference entries.",
		usageExtraFields:
			"Any extra field inside the block, besides type and name, is shown as \"Session notes\" without " +
			"modifying the original entry.",
		usageCommands:
			"Use the commands (ctrl+p) searching for \"Cairn\" to create new entries, insert references, open Warden tools, or generate a random entry.",
	},

	commands: {
		reindex: "Reindex Cairn entries",
		insertReference: "Insert Cairn reference",
		randomEntry: "Random entry",
		guardianTools: "Warden tools (Fate, Reaction, Weather, Events)",
		newCharacter: "New character sheet",
		rollCharacter: "Roll a new character",
	},

	notices: {
		noteCreateFailed: (err) => `Couldn't create the note: ${err}`,
		copyExists: "A copy already exists in your folder; opening it.",
		copyCreateFailed: (err) => `Couldn't create the copy: ${err}`,
	},
};

export function getStrings(lang: Language): CairnStrings {
	return lang === "en" ? en : es;
}