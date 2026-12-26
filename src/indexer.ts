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

interface Note {
	type: CairnType;
	name: string;
	aliases: string[];
	file: TFile;
	frontmatter: Record<string, unknown>;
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

    // By catalog id. Includes entries that only exist in another language.
    private byId = Object.fromEntries(TYPES.map((t) => [t, new Map<string, CairnEntry>()])) as Record<
        CairnType,
        Map<string, CairnEntry>
    >;

    // The vault's notes with a cairn_type, as last read.
    private notes = new Map<TFile, Note>();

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

    private loadBuiltinData() {
        const lang = this.settings.language;
        const catalogs = BUILTIN_CATALOGS[lang] ?? BUILTIN_CATALOGS.en;
        for (const t of DATA_TYPES) this.builtin[t] = catalogs[t];

        const rollTables = BUILTIN_ROLL_TABLES[lang] ?? BUILTIN_ROLL_TABLES.en;
        this.scars = rollTables.scars;
        this.dungeonEvents = rollTables.dungeonEvents;
        this.wildernessEvents = rollTables.wildernessEvents;
    }

    /** Reads everything again: catalog and vault. */
    rebuild() {
        this.loadBuiltinData();
        this.notes.clear();
        for (const file of this.app.vault.getMarkdownFiles()) {
            const note = this.readNote(file);
            if (note) this.notes.set(file, note);
        }
        for (const t of TYPES) this.build(t);
    }

    /** Reads again a single note that changed, moved or was deleted. Returns false if that doesn't affect the index. */
    update(file: TFile): boolean {
        const exists = this.app.vault.getAbstractFileByPath(file.path) === file;
        const before = this.notes.get(file);
        const after = exists ? this.readNote(file) : null;
        if (!before && !after) return false;
        if (after) this.notes.set(file, after);
        else this.notes.delete(file);
        for (const t of new Set([before, after])) if (t) this.build(t.type);
        return true;
    }

    private readNote(file: TFile): Note | null {
        const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
        const type = fm["cairn_type"];
        if (typeof type !== "string" || !(TYPES as string[]).includes(type)) return null;

        const name = (typeof fm["name"] === "string" && fm["name"].trim()) || file.basename;
        const rawAliases = fm["aliases"];
        const aliases: string[] = Array.isArray(rawAliases)
            ? rawAliases.map(String)
            : typeof rawAliases === "string"
            ? [rawAliases]
            : [];
        return { type: type as CairnType, name, aliases, file, frontmatter: fm };
    }

    /** Puts together the entries of one type: the catalog first, then the notes over it. */
    private build(type: CairnType) {
        this.entries[type].clear();
        this.byId[type].clear();
        if (type !== "character") {
            for (const catalogs of Object.values(BUILTIN_CATALOGS)) {
                for (const raw of catalogs[type]) this.byId[type].set(raw.id, builtinEntry(type, raw));
            }
            for (const raw of this.builtin[type]) this.add(builtinEntry(type, raw));
        }

        // Always in the same order, so it doesn't matter which one was read last.
        const notes = [...this.notes.values()].filter((n) => n.type === type);
        for (const note of notes.sort((a, b) => (a.file.path < b.file.path ? -1 : 1))) {
            const { name, file, frontmatter } = note;
            const aliases = [...note.aliases];
            const id = MAIN_NAMES.get(key(type, name)) ?? null;
            // Take over every name of the entry this one replaces, so none
            // keeps pointing to the old one.
            const replaced = id === null ? this.entries[type].get(normalize(name)) : this.byId[type].get(id);
            if (replaced && (id !== null || normalize(replaced.name) === normalize(name))) {
                const known = new Set([name, ...aliases].map(normalize));
                for (const n of [replaced.name, ...replaced.aliases]) {
                    if (this.entries[type].get(normalize(n)) === replaced && !known.has(normalize(n))) aliases.push(n);
                }
            }
            this.add({ type, id, name, file, frontmatter, description: "", aliases, source: "vault" });
        }
    }

    private add(entry: CairnEntry) {
        for (const n of [entry.name, ...entry.aliases]) this.entries[entry.type].set(normalize(n), entry);
        if (entry.id !== null) this.byId[entry.type].set(entry.id, entry);
    }

    /** Looks an entry up by name or alias. Catalog names in another language work too. */
    find(type: CairnType, name: string): CairnEntry | undefined {
        const id = ALL_NAMES.get(key(type, name));
        return this.entries[type].get(normalize(name)) ?? (id === undefined ? undefined : this.get(type, id));
    }

    get(type: CairnType, id: string): CairnEntry | undefined {
        return this.byId[type].get(id);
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