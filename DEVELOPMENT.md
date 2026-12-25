# Developing Cairn Companion

A guide for continuing to develop the plugin on your own: how to set up the
environment, how the code is organized, how to add new things, and how to
publish it.

## Recommended dev environment

Create a test vault.

### Install "Hot Reload"

In that vault: Settings → Community plugins → search for **"Hot Reload"**
(by pjeby) → install and enable it.

Hot Reload only watches plugins with a `.hotreload` file in their folder. `npm run dev` creates it
when `CAIRN_DEV_VAULT_PLUGIN_DIR` is set (see below). If you build in the plugin folder itself, create it by hand.

### Link plugin

Either clone the plugin inside the `.obsidian/plugins/` folder in the test vault.
Or, symlink it from wherever you cloned it.


### Build plugin in vault.

```bash
export CAIRN_DEV_VAULT_PLUGIN_DIR="/path/to/vault/.obsidian/plugins/cairn-companion"
npm install
npm run dev
```

This rebuilds on every change to the code, the data, `styles.css` or `manifest.json`.

### Tips

To debug: `Ctrl+Shift+I` (Windows/Linux) or `Cmd+Opt+I` (Mac) inside Obsidian opens Chrome DevTools.

Things "Hot Reload" does **not** reload automatically:
- Changes to `manifest.json` that affect `minAppVersion` or `id` — for
  those, disable and re-enable the plugin by hand, or restart Obsidian.

### Build without vault

```bash
npm run build     # production build (minified) in the project root
npm run package   # build + packages dist/cairn-companion and cairn-companion.zip
```


### Checks

```bash
npm run lint
npm test          # rules, inventory, index and the catalogs in data/
```

CI runs build, lint and tests on every pull request and on `master`.

## How the code is organized

| File | |
|---|---|
| `main.ts` | Plugin entry point: commands, settings, creating notes |
| `rules.ts` | Cairn rules: dice, damage, slots, armor, saves, rolling characters |
| `values.ts` | Reads and writes catalog values (damage, armor, uses, gear) |
| `items.ts` | Reads and edits inventory lists |
| `indexer.ts`, `data.ts` | Index of built-in entries and notes; the bundled catalogs |
| `card.ts`, `fields.ts`, `background.ts`, `dice-buttons.ts` | Entry cards |
| `sheet.ts`, `inventory.ts`, `new-character.ts` | Character sheet and character creation |
| `autolink.ts`, `tooltip.ts`, `suggest.ts` | Mentions in text and autocomplete |
| `i18n.ts` | Texts of the interface |

`rules.ts`, `values.ts` and `items.ts` don't depend on Obsidian, so `npm test` can run them in Node. Tests are
next to the code, in `*.test.ts`.

## Adding or modifying entry data

The files in `data/$lang/*.json` must always be official Cairn 2e material.
For the moment we are not considering adding data from adventures, homebrew etc.
But you can create those entries in your vault and share them yourself.

### Entry format

The catalogs have the same shape in every language, and `npm test` checks it (see `src/data.test.ts`).

- `id`: the same in every language, like `long-sword`. **Never change one**: it's what links the translations.
- `name`, `description` (markdown) and optional `aliases`.
- The rest depends on the type. Values are structured, without words, so only texts need translation:

| Field | Format |
|---|---|
| `damage` | `{"dice": ["1d8", "1d8"], "blast": true}`. Several dice: the highest counts. Also `flat` (fixed damage), `stat` (`fue`, `des` or `vol`: damages it instead of HP) and `ignoresArmor` |
| `armor` | `{"value": 1, "bonus": true}`; `bonus` is a "+1". For monsters and hirelings, just a number |
| `uses` | `{"count": 3, "unit": "use"}`, or `"charge"` |
| `quality` | list of `petty`, `bulky`, `relic`, `slow` |
| `extraSlots` | slots that a cart or a mount adds |
| `attacks` | list of `{"name": "bite", ...}` with the fields of `damage`; `"or": true` if it's an alternative to the previous one |
| `gear` | list of `{"id", "name", "damage", "armor", "uses", "quality", "note"}`, or `{"gold": "3d6"}`. `id` is that of the object, if it's in the catalog |
| `names`, `tables` | backgrounds: ten names, and two `{"question", "rows"}` with six rows. Each row has `text`, and optionally `name`, `gear`, `gold`, `hp` and `rolls` (`bond` or `omen`) |

Notes can use this format too, or the text described in the README.

When both languages disagree on a stat, the test fails unless the entry is in `KNOWN_DIFFERENCES`. Those are
errors pending review: when you fix one, remove it from there.

### Adding a new language

1. Copy a folder of `data/` and translate the texts, keeping the `id`s and field names. Use an official translation, and add
   its attribution to `data/LICENSE`.
2. Import the files in `src/data.ts`.
3. Add the language to `Language` in `src/settings.ts`, its texts to `src/i18n.ts` and `src/examples.ts`, and the option to the
   settings in `src/main.ts`.
4. Add its words to the regular expressions of `src/values.ts`, so that notes can be written in it.

## Publishing the plugin

```bash
npm version patch   # or minor / major. updates package.json, manifest.json and versions.json
git push
git push --tags
```

`.github/workflows/release.yml` is triggered on a tag published: it
builds, checks that the tag matches `manifest.json`, and creates a GitHub
Release with `main.js`, `manifest.json`, `styles.css`, and a
`cairn-companion.zip` attached. **The tag has to be exactly the version without the v prefix**.

The plugin is in Obsidian's community plugins, which takes new versions from the GitHub releases.

### Things to check before publishing

- **Mobile**: `isDesktopOnly` is set to `false`, but the plugin hasn't been
  tested on Obsidian mobile. Tooltips depend on the mouse, so they are the first thing to check.
- **Data under a different license**: `data/*/*.json` is Cairn 2e content under CC BY-SA 4.0, not MIT. It's bundled
  into `main.js`, whose header carries the attribution (see `esbuild.config.mjs`).
