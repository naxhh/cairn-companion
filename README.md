# Cairn Companion (Obsidian)

An unofficial plugin for running **Cairn 2e** campaigns in Obsidian.

Ships with the Cairn 2e catalog in **English and Spanish** (text under CC BY-SA 4.0,
see [License](#license)): more than 300 objects (weapons, armor, market items, background
items, relics...), 100 spells, the 84 monsters of the Warden's Guide bestiary, 20 backgrounds with
their names and tables, 12 hirelings, 20 bonds and 20 omens.
*Extend* that catalog with your own notes anywhere in the vault.

Interactive character sheet (with instant updates), automatic mentions with hover previews, dice rolling (with support for the [Dice Roller](https://community.obsidian.md/plugins/obsidian-dice-roller) community plugin if installed), and quick tools for the Guardian.

## Table of contents
- [Installation](#installation)
- [Notes Embed](#notes-embed)
- [Commands](#commands)
- [Create examples](#create-examples)
- [Notes location](#notes-location)
- [Expected frontmatter per type](#expected-frontmatter-per-type)
- [Automatic mentions in text](#automatic-mentions-in-text)
- [Creating a character](#creating-a-character)
- [Character sheet](#character-sheet)
- [Dice](#dice)
- [Guardian tools](#guardian-tools)
- [Troubleshooting](#troubleshooting)
- [Updating the plugin](#updating-the-plugin)
- [License](#license)


## Installation

In Obsidian: Settings → Community plugins → Browse → search for "Cairn Companion", install it and enable it.

To install it by hand, download `cairn-companion.zip` from the
[latest release](https://github.com/naxhh/cairn-companion/releases/latest), unzip it into
`YourVault/.obsidian/plugins/` and enable the plugin in the settings.

_Want to modify the plugin or build it yourself? Check **[DEVELOPMENT.md](DEVELOPMENT.md)**_


## Notes Embed

You can embed any content using the `cairn` code block.
All blocks require a `type` and `name` property:

````
```cairn
type: object
name: "Long sword"
```
````

`type` accepts: `object`, `skill`, `spell`, `npc`, `monster`, `background`,
`hireling`, `bond`, `omen` and `character`. Plus the special `tools` (see
[Guardian tools](#guardian-tools)).

While you type inside the block, **both fields autocomplete** to ease your experience.

Any other field you write inside the block only affects that block, never the original entry. The fields of
that type (`attitude`, `armor`...) replace the value shown in the card, and the rest are shown as "Session notes":

````
```cairn
type: npc
name: "Aldric the Merchant"
behavior: Friendly
notes: Lost his caravan in the Vado ambush
```
````

If the block can't find the entry, a button appears to create it. If `type` or `name` is missing, or the type doesn't exist, it shows a warning with the expected format instead of failing silently.


## Commands

The plugin offers commands for extra ease of usage. Use the Ctrl/Cmd+P command palette.
Their names are in the plugin's language; after changing it, restart Obsidian to see them translated.

- **Insert Cairn reference**: pick a type, then search by name across everything
  indexed, and the full block is inserted at the cursor.
- **Roll a new character**: see [Creating a character](#creating-a-character).
- **New object**, **New NPC**, **New monster**, **New spell**, **New background**, **New hireling**,
  **New bond**, **New omen**, **New trait or skill** and **New character sheet**: each one asks for a
  name and creates an empty note in your default folder (Settings → "Default folder").
- **Random entry** and **Warden tools**: see [Guardian tools](#guardian-tools).
- **Reindex Cairn entries**: reads every note of the vault again.


## Create examples

Sometimes it's easier to see how it works than to read this guide. For that, go to the plugin settings and click "Create examples".

It will generate one sample note per type, plus an
already-filled-in character sheet and a note showing every block in action.
These are always created in the fixed `cairn-examples/` folder, regardless of
your "default folder" — so they're easy to delete all at once when you don't
need them anymore.

## Notes location

Notes are loaded into the index regardless of where they are placed in the vault.
Type detection is **always based on the `cairn_type` frontmatter property**.

Organize your vault however you like.

A note of yours replaces the built-in entry with the same type and name, in either language. Delete the note and the built-in one comes back. If two of your notes share type and name, which one wins isn't guaranteed.

Built-in entries can be found by their name in English or Spanish, whatever the plugin's language is.

The "default folder" is a location to place the plugin created entries but doesn't restrict anything else.


## Expected frontmatter per type

| Type | Fields |
|---|---|
| `object` | `damage`, `armor`, `cost`, `slot`, `quality` (list), `uses`, `recharge` |
| `skill` | `category` |
| `spell` | `cost` |
| `npc` | `role`, `location`, `fue`, `des`, `vol`, `pg`, `armor`, `attitude` |
| `monster` | `fue`, `des`, `vol`, `pg`, `armor`, `attacks` (list), `moral`, `detachment` (`true`), `abilities` (list) |
| `background` | `names` (list), `gear` (list), `tables` (see [DEVELOPMENT.md](DEVELOPMENT.md#entry-format)) |
| `hireling` | `cost` (per day), `role`, `fue`, `des`, `vol`, `pg`, `armor`, `gear` (list) |
| `bond` | `gear` (list), optional |
| `omen` | (description only) |
| `character` | see [Character sheet](#character-sheet) below |

`fue`, `des`, `vol` and `pg` are STR, DEX, WIL and HP. The field names are the same in both languages.

Write the values as in the book, in English or Spanish:

| Field | Examples |
|---|---|
| `damage` | `"d6"`, `"1d8+1d8"`, `"1d12 (blast)"` |
| `armor` | `1`, `"+1"` for shields and the like. Keep the quotes: without them YAML drops the `+` |
| `uses` | `3`, `"3 uses"`, `"1 charge"` |
| `quality` | `["Bulky"]`, `["Petty"]`, `["Relic"]`, `["+4 slots"]` for carts and mounts |
| `attacks` | `["bite (1d10), claws (1d8+1d8)"]` |
| `gear` | `["3d6 gold pieces", "Rations (3 uses)", "Sword (1d8)"]` |

The body of your own note (everything after the frontmatter) is used as the
description and rendered as normal markdown inside the card.

## Automatic mentions in text

If you type the name of a catalog entry inside a normal sentence:

```
Under the tree they found a scroll of Detect Magic.
```

Hovering over it in **reading view** mode shows a floating summary card; clicking it opens the note if the entry has one, or a full preview with the same buttons as the block if it's a built-in entry.

Single words need at least 6 characters by default, which is configurable. Names of several words are always detected.
It can also be disabled with the option "Detect mentions automatically".


## Creating a character

The **Roll a new character** command follows the character creation of the Player's Guide. You choose, or
leave to chance, the background and the name. You can swap two attributes, and say if this is the
youngest character of the group. The rest is rolled: HP, traits, bond, age, gold, the two
tables of the background and, for the youngest, an omen.

The result is a character note with its sheet filled in and the starting gear in the inventory. Your own
backgrounds, bonds and omens can come up too.

Some characters start with 10 or 11 slots taken: that is what their official gear adds up to.
A few things are left to you, such as spending the gold that some tables give in items.


## Character sheet

Provides two views, the full one by default and a small one using `mode: small`.
Everything you change is saved in the frontmatter of the character's note.

- **Damage**: "Apply damage" subtracts the armor (3 at most), then takes HP, and what is left over comes off STR.
  If HP lands exactly on 0 you get the scar; if STR is damaged, a button for the save against critical damage. HP
  and STR must be filled in.
- **States**: Deprived characters can't recover HP by resting. Critical damage is marked when that save fails; unmark
  it once the character gets help.
- **Armor**: worked out from what the character carries, up to 3. Type a number to use that instead,
  0 included; empty the field to go back.
- **Inventory**: each object takes one slot, bulky ones two and petty ones none. Each point of Fatigue takes
  one. Carts and mounts add theirs. With every slot taken the sheet warns you and offers to set HP to 0, but
  never does it on its own.
- **Rolls**: weapon attacks and saves.

| Field | |
|---|---|
| `player`, `background`, `age`, `gold`, `notes` | |
| `fue`, `des`, `vol`, `pg` | current values; the maximum goes in `fue_max`, `des_max`, `vol_max`, `pg_max` |
| `armor` | empty = worked out from the inventory |
| `fatigue` | number |
| `deprived`, `critical` | `true` or `false` |
| `inventory`, `insignificant` | lists of objects; the second one doesn't count slots |
| `mode` | `all` or `small` |

An object in those lists is `{name: "Torch", qty: 2, uses: 3}`: `qty` is how many there are, and `uses` what is
left of the one in use. For things that aren't in the catalog you can also write their `damage`, `armor`,
`quality` or a `note` there.

**Notes from version 1.1.0 or older** used `qty` for both things. For objects with uses, an entry without `uses` is
read as a single object: `{name: Torch, qty: 3}` is one torch with 3 uses left. If you had three torches, set the
quantity again in the sheet. Your notes aren't changed until you edit that object.


## Dice

Any value with dice notation in a card's fields has a 🎲 button next to it: an object's damage, a background's "3d6 gold", a
character sheet's saves... When a monster has several attacks, each one has its own.

Dice joined with a plus (`d8+d8`) are rolled together and only the highest counts, as in the
rules. `2d6` adds both dice up, and `1d6+1` adds the 1.

Damage also has buttons to roll it enhanced (**▲**, 1d12) or impaired (**▼**, 1d4).

Uses [Dice Roller](https://community.obsidian.md/plugins/obsidian-dice-roller) if installed. Defaults to a less sophisticated custom implementation if not.


## Guardian tools

These are GM tools to help during a session.

Open them with the **Warden tools** command.

Or embed them in a note (this is the only type that doesn't require a name):

````
```cairn
type: tools
```
````

It provides the following helpers:

- **Fate Die** (1d6)
- **NPC Reaction** (2d6 → Hostile / Cautious / Curious / Friendly / Helpful)
- **Weather**, by season (Spring / Summer / Fall / Winter)
- **Events** in the dungeon and in the wilderness (1d6)


For inspiration, a **Random entry** command is also provided.
Pick a type and it shows you a random entry from that catalog (built-in and custom).

The entry can be re-rolled (🎲) or inserted into the current note (📋)


## Troubleshooting

**I can't find my notes / it can't find an entry I know exists.**
Check that the note has `cairn_type: <type>` in its frontmatter — being in a
specific folder isn't enough, detection is only based on that property. If you just
created or edited the note, wait a moment: cards update about half a second after each change. If "Reindex automatically" is off in the settings, use the "Reindex Cairn entries" command.

**Some texts are still in the other language after changing it.**
Command names change when Obsidian restarts, and Warden tools embedded in an open note when you reopen it. In Spanish,
part of the hirelings' gear is in English: there is no official translation of it.

**A `cairn` block shows a warning instead of the card.**
It's missing `type` or `name`, or `type` isn't one of the valid ones — the
warning itself tells you what's wrong.

**Names in my text don't turn into links.**
Automatic mentions only work in **reading view**. Cards and character sheets work in Live Preview too.

## Updating the plugin

Settings → Community plugins → Check for updates.

If you installed it by hand, replace the contents of `YourVault/.obsidian/plugins/cairn-companion/` with
the ones of the new `cairn-companion.zip` and restart Obsidian. Your notes aren't affected.

## License

The plugin's code is MIT — see [`LICENSE`](LICENSE).

That covers everything **except** `data/*/*.json`, the bundled Cairn 2e catalog,
which is under CC BY-SA 4.0 — see [`data/LICENSE`](data/LICENSE):

- English: a structured transcription of the Cairn 2e SRD by Yochai Gal (cairnrpg.com).
- Spanish: the translation by [La Esquina del Rol](https://laesquinadelrol.itch.io/guia-del-jugador).

If you modify or redistribute the data files, it's under CC BY-SA 4.0, not the MIT terms above.
