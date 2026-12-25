import {
	App,
	TFile,
} from "obsidian";
import { CairnType, DATA_TYPES, TYPES, RollTableEntry } from "./types";
import type { CairnSettings } from "./settings";
import { normalize } from "./utils";
import { BUILTIN_CATALOGS, BUILTIN_ROLL_TABLES } from "./data";


export interface CairnEntry {
	type: CairnType;
	id: string | null; // catalog id, the same in every language; null = not in the catalog
	name: string;
	file: TFile | null; // null = entrada incorporada, sin nota propia
	frontmatter: Record<string, unknown>;
	description: string; // solo se usa para entradas incorporadas (sin archivo)
	aliases: string[];
	source: "builtin" | "vault";
}

export interface BuiltinRaw {
	id: string;
	name: string;
	description?: string;
	aliases?: string[];
	[key: string]: unknown;
}

const key = (type: CairnType, name: string) => `${type}:${normalize(name)}`;

// Catalog names of every language → id. An id is the same entry in all of them.
const MAIN_NAMES = new Map<string, string>();
const ALL_NAMES = new Map<string, string>();
for (const catalogs of Object.values(BUILTIN_CATALOGS)) {
    for (const t of DATA_TYPES) {
        for (const raw of catalogs[t]) {
            MAIN_NAMES.set(key(t, raw.name), raw.id);
            for (const n of [raw.name, ...(raw.aliases ?? [])]) ALL_NAMES.set(key(t, n), raw.id);
        }
    }
}

function builtinEntry(type: CairnType, raw: BuiltinRaw): CairnEntry {
    const { id, name, description = "", aliases = [], ...frontmatter } = raw;
    return { type, id, name, file: null, frontmatter, description, aliases, source: "builtin" };
}

export class CairnIndex {
    // By name and alias: the user's notes and the catalog in their language.
    entries: Record<CairnType, Map<string, CairnEntry>> = {
        object: new Map(),
        skill: new Map(),
        spell: new Map(),
        npc: new Map(),
        monster: new Map(),
        background: new Map(),
        hireling: new Map(),
        bond: new Map(),
        omen: new Map(),
        character: new Map(),
    };

    // By type and catalog id. Includes entries that only exist in another language.
    private byId = new Map<string, CairnEntry>();

    builtin: Record<Exclude<CairnType, "character">, BuiltinRaw[]> = {
        object: [],
        skill: [],
        spell: [],
        npc: [],
        monster: [],
        background: [],
        hireling: [],
        bond: [],
        omen: [],
    };

    scars: RollTableEntry[] = [];
    dungeonEvents: RollTableEntry[] = [];
    wildernessEvents: RollTableEntry[] = [];

    constructor(private app: App, private settings: CairnSettings) {}

    clear() {
        for (const t of TYPES) this.entries[t].clear();
        this.byId.clear();
    }

    private loadBuiltinData() {
        const lang = this.settings.language;
        const catalogs = BUILTIN_CATALOGS[lang] ?? BUILTIN_CATALOGS.en;
        for (const t of DATA_TYPES) this.builtin[t] = catalogs[t];

        const rollTables = BUILTIN_ROLL_TABLES[lang] ?? BUILTIN_ROLL_TABLES.en;
        this.scars = rollTables.scars;
        this.dungeonEvents = rollTables.dungeonEvents;
        this.wildernessEvents = rollTables.wildernessEvents;
    }

    rebuild() {
        this.loadBuiltinData();
        this.clear();

        for (const t of DATA_TYPES) {
            for (const catalogs of Object.values(BUILTIN_CATALOGS)) {
                for (const raw of catalogs[t]) this.byId.set(key(t, raw.id), builtinEntry(t, raw));
            }
            for (const raw of this.builtin[t]) this.add(builtinEntry(t, raw));
        }

        const files = this.app.vault.getMarkdownFiles();
        for (const file of files) {
            const cache = this.app.metadataCache.getFileCache(file);
            const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;

            const fmType = fm["cairn_type"];
            if (typeof fmType !== "string" || !(TYPES as string[]).includes(fmType)) continue;
            const type = fmType as CairnType;

            const name = (typeof fm["name"] === "string" && fm["name"].trim()) || file.basename;
            const rawAliases = fm["aliases"];
            const aliases: string[] = Array.isArray(rawAliases)
                ? rawAliases.map(String)
                : typeof rawAliases === "string"
                ? [rawAliases]
                : [];

            const id = MAIN_NAMES.get(key(type, name)) ?? null;
            // Take over every name of the entry this one replaces, so none
            // keeps pointing to the old one.
            const replaced = id === null ? this.entries[type].get(normalize(name)) : this.byId.get(key(type, id));
            if (replaced && (id !== null || normalize(replaced.name) === normalize(name))) {
                const known = new Set([name, ...aliases].map(normalize));
                for (const n of [replaced.name, ...replaced.aliases]) {
                    if (this.entries[type].get(normalize(n)) === replaced && !known.has(normalize(n))) aliases.push(n);
                }
            }

            this.add({ type, id, name, file, frontmatter: fm, description: "", aliases, source: "vault" });
        }
    }

    private add(entry: CairnEntry) {
        for (const n of [entry.name, ...entry.aliases]) this.entries[entry.type].set(normalize(n), entry);
        if (entry.id !== null) this.byId.set(key(entry.type, entry.id), entry);
    }

    /** Looks an entry up by name or alias. Catalog names in another language work too. */
    find(type: CairnType, name: string): CairnEntry | undefined {
        const id = ALL_NAMES.get(key(type, name));
        return this.entries[type].get(normalize(name)) ?? (id === undefined ? undefined : this.get(type, id));
    }

    get(type: CairnType, id: string): CairnEntry | undefined {
        return this.byId.get(key(type, id));
    }

    /** The name as written, or its translation if it is a catalog name in another language. */
    displayName(type: CairnType, name: string): string {
        return this.entries[type].has(normalize(name)) ? name : this.find(type, name)?.name ?? name;
    }

    list(type: CairnType): CairnEntry[] {
        const seen = new Set<CairnEntry>();
        const out: CairnEntry[] = [];
        for (const e of this.entries[type].values()) {
            if (!seen.has(e)) {
                seen.add(e);
                out.push(e);
            }
        }
        return out.sort((a, b) => a.name.localeCompare(b.name));
    }
}