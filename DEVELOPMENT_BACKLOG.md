List of items to work on. Anything in future ideas is something to look into at a future moment.
While the TODO iteams are the ones I'm trying to focus on.
That said, PR's are welcome for any point in both lists.

## TODO
- Manual review ES data
- Manual review EN data
- Fix the known data errors (see below)
- Move roll tables to the index not the plugin
- Unbind and re-bind commands on language change
- The damage result shows at the bottom of the sheet, far from its button
- The autocomplete of `type:` stays open after picking one
- Tooltips show Markdown marks (`**`, `#`)
- Test on mobile

### Known data errors
Checked against the English SRD:
- EN relics without `bulky`: Moth Mirror, Tupshead Crown
- EN relics without `petty`: Coin of the Father, Gate Chalk, Homunculus Nail, Obliteration Scroll, Ring of the Snake, Stonewax Gum, Veilsilk Grip
- ES Trol: has claw 1d8 and club 1d10, should be bite 1d10 and claws 1d8+1d8

Pending review: the other differences between languages, listed in `KNOWN_DIFFERENCES` in `src/data.test.ts`.

## Future ideas
- Setting seeds helpers
- Forest/Dungeon seeds creation
- Maybe add adventures npcs/monsters?
- Quick NPC creation
- Name rolling (faction, realm, terrain, forest)


## Done
- Review License shenanigans
- Tweak DEVELOPMENT.md
- Tweak README.md
- Review build tooling
- Separate code in modules
- i18n for EN plugin
- i18n move entries to /data (scars, dungeonEventsTable, wildernessEventsTable)
- Add EN data
- Review code
- Review deps versions
- Publish into obsidian marketplace (pass checks)
- Fix "not found dice roller" plugin
- Improve dice roller implementation so we don't need to pass the plugin/app everywhere
- Fix data folder not being downloaded when installing the plugin from obsidian marketplace
- The "reading" view doesn't find the items in the index
- run dev is not really working.
- Object has "uses" property but is not used in the card or character inventory.
- Diff of hireling and npc: hirelings have a daily cost and carry gear
- Follow the rules for damage, armor, scars and joined dice
- Create characters, with the tables of the backgrounds
- Fatigue, Deprived and critical damage in the character sheet
- Tests and CI
