import { test } from "node:test";
import assert from "node:assert/strict";
import type { App, TFile } from "obsidian";
import { CairnIndex } from "./indexer";
import { DEFAULT_SETTINGS, Language } from "./settings";

type Notes = Record<string, Record<string, unknown>>; // path → frontmatter

function fakeVault(notes: Notes) {
	const files = Object.keys(notes).map((path) => ({ path, basename: path.replace(/^.*\/|\.md$/g, "") }));
	const app = {
		vault: { getMarkdownFiles: () => files },
		metadataCache: { getFileCache: (f: TFile) => ({ frontmatter: notes[f.path] }) },
	} as unknown as App;
	return { app, files };
}

function indexWith(language: Language, notes: Notes = {}): CairnIndex {
	const index = new CairnIndex(fakeVault(notes).app, { ...DEFAULT_SETTINGS, language });
	index.rebuild();
	return index;
}

test("a name in the other language finds the same entry", () => {
	for (const [language, own, other] of [["en", "Long Sword", "Espada larga"], ["es", "Espada larga", "Long Sword"]] as const) {
		const index = indexWith(language);
		const entry = index.find("object", other)!;
		assert.equal(entry, index.find("object", own));
		assert.equal(entry, index.get("object", "long-sword"));
		assert.equal(entry.name, own);
		assert.equal(index.displayName("object", other), own);
		assert.equal(index.displayName("object", "My thing"), "My thing");
	}
});

test("an entry that only exists in the other language is found but not listed", () => {
	const index = indexWith("es");
	assert.equal(index.find("object", "Tin helm")?.id, "tin-helm");
	assert.ok(!index.list("object").some((e) => e.id === "tin-helm"));
	assert.equal(indexWith("en").find("object", "Tin helm")?.id, "tin-helm");
});

test("a note replaces the built-in entry under all its names", () => {
	for (const language of ["en", "es"] as const) {
		const index = indexWith(language, { "Espada larga.md": { cairn_type: "object", damage: "2d10" } });
		for (const name of ["Espada larga", "long sword"]) {
			assert.equal(index.find("object", name)?.frontmatter.damage, "2d10", `${name} in ${language}`);
		}
		assert.equal(index.list("object").filter((e) => e.id === "long-sword").length, 1);
	}
});

test("a note named like an alias is an entry of its own", () => {
	const raw = indexWith("es").list("object").find((e) => e.aliases.length > 0)!;
	const index = indexWith("es", { "x.md": { cairn_type: "object", name: raw.aliases[0] } });
	assert.equal(index.find("object", raw.name)?.source, "builtin");
	assert.equal(index.find("object", raw.aliases[0])?.source, "vault");
	assert.equal(index.find("object", raw.aliases[0])?.id, null);
});
