import { test } from "node:test";
import assert from "node:assert/strict";
import type { App, TFile } from "obsidian";
import { CairnIndex } from "./indexer";
import { DEFAULT_SETTINGS, Language } from "./settings";

type Notes = Record<string, Record<string, unknown>>; // path → frontmatter

/** A vault whose files can be changed through `files`, like Obsidian's: a renamed file keeps its object. */
function fakeVault(notes: Notes) {
	const files = new Map<TFile, Record<string, unknown>>();
	const app = {
		vault: {
			getMarkdownFiles: () => [...files.keys()],
			getAbstractFileByPath: (path: string) => [...files.keys()].find((f) => f.path === path) ?? null,
		},
		metadataCache: { getFileCache: (f: TFile) => ({ frontmatter: files.get(f) }) },
	} as unknown as App;
	const add = (path: string, fm: Record<string, unknown>) => {
		const [file] = [{ path, basename: path.replace(/^.*\/|\.md$/g, "") }] as unknown as TFile[];
		files.set(file, fm);
		return file;
	};
	for (const [path, fm] of Object.entries(notes)) add(path, fm);
	return { app, files, add };
}

function newIndex(app: App, language: Language): CairnIndex {
	const index = new CairnIndex(app, { ...DEFAULT_SETTINGS, language });
	index.rebuild();
	return index;
}

const indexWith = (language: Language, notes: Notes = {}) => newIndex(fakeVault(notes).app, language);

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

/* Updating a single note */

const damageOf = (index: CairnIndex, name: string) => index.find("object", name)?.frontmatter.damage;

test("a changed, renamed or deleted note is read again on its own", () => {
	const { app, files, add } = fakeVault({});
	const index = newIndex(app, "en");
	const builtin = index.find("object", "Long Sword");

	const note = add("Long Sword.md", { cairn_type: "object", damage: "2d10" });
	assert.equal(index.update(note), true);
	assert.equal(damageOf(index, "long sword"), "2d10");
	assert.equal(damageOf(index, "Espada larga"), "2d10");

	files.set(note, { cairn_type: "object", damage: "3d10" });
	index.update(note);
	assert.equal(damageOf(index, "Long Sword"), "3d10");

	// Renamed: the built-in entry is back, the note is another one.
	Object.assign(note, { path: "Big Sword.md", basename: "Big Sword" });
	index.update(note);
	assert.deepEqual(index.find("object", "Long Sword"), builtin);
	assert.equal(damageOf(index, "Big Sword"), "3d10");

	files.set(note, { cairn_type: "monster" });
	index.update(note);
	assert.equal(index.find("object", "Big Sword"), undefined);
	assert.equal(index.find("monster", "Big Sword")?.file, note);

	files.set(note, {});
	assert.equal(index.update(note), true);
	assert.equal(index.find("monster", "Big Sword"), undefined);
	assert.equal(index.update(note), false); // just a note now

	files.set(note, { cairn_type: "object", name: "Long Sword" });
	index.update(note);
	assert.equal(index.find("object", "Long Sword")?.source, "vault");
	files.delete(note);
	index.update(note);
	assert.deepEqual(index.find("object", "Long Sword"), builtin);
});

test("deleting one of two notes with the same name leaves the other", () => {
	const { app, files, add } = fakeVault({});
	const notes = ["a/Orb.md", "b/Orb.md"].map((path) => add(path, { cairn_type: "object", damage: path }));
	const index = newIndex(app, "en");
	assert.equal(damageOf(index, "Orb"), "b/Orb.md");
	files.delete(notes[1]);
	index.update(notes[1]);
	assert.equal(damageOf(index, "Orb"), "a/Orb.md");
});

test("updating note by note gives the same index as reading the vault again", () => {
	let seed = 7;
	const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
	const names = ["Long Sword", "Espada larga", "Torch", "Orb", "Wolf"];
	const types = ["object", "monster", "character", "nothing"];
	const { app, files, add } = fakeVault({});
	const index = newIndex(app, "es");
	for (let i = 0; i < 300; i++) {
		const all = [...files.keys()];
		const fm = { cairn_type: types[random(4)], name: names[random(7)], aliases: [names[random(5)]], damage: `${i}` };
		let file = all[random(all.length || 1)];
		const action = random(5);
		if (!file || action === 0) file = add(`${i}.md`, fm);
		else if (action === 1) files.delete(file);
		else if (action === 2) Object.assign(file, { path: `moved ${i}.md`, basename: `moved ${i}` });
		else files.set(file, fm);
		index.update(file);
		assert.deepEqual(index.entries, newIndex(app, "es").entries, `step ${i}`);
	}
});
