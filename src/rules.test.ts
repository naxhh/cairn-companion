import test from "node:test";
import assert from "node:assert/strict";
import {
	applyDamage,
	armorFromItems,
	combineRolls,
	parseFormula,
	rollAttributes,
	rollCharacter,
	rollDice,
	saveSucceeds,
	splitDiceText,
	swapAttributes,
} from "./rules";

const attacks = (text: string) => splitDiceText(text).map((s) => [s.label, ...s.formulas]);
const formulas = (text: string) => splitDiceText(text).flatMap((s) => s.formulas);

test("finds dice with and without a leading count", () => {
	assert.deepEqual(formulas("d6"), ["d6"]);
	assert.deepEqual(formulas("1d6 (blast)"), ["1d6"]);
	assert.deepEqual(formulas("d8 + d8"), ["d8+d8"]);
	assert.deepEqual(formulas("3d6 gold"), ["3d6"]);
	assert.deepEqual(formulas("1d6 + 1"), ["1d6+1"]);
	assert.deepEqual(formulas("1d6 - 12d4"), ["1d6", "12d4"]);
	assert.deepEqual(formulas("4 (to STR)"), []);
	assert.deepEqual(formulas("Aldric2 the 2nd"), []);
});

test("gives each attack in a string its own label", () => {
	assert.deepEqual(attacks("bite (1d10), claws (1d8+1d8)"), [["bite (1d10)", "1d10"], ["claws (1d8+1d8)", "1d8+1d8"]]);
	assert.deepEqual(attacks("short sword (1d6) or short bow (1d6)"), [["short sword (1d6)", "1d6"], ["short bow (1d6)", "1d6"]]);
	assert.deepEqual(attacks("lanza (d8) o arco corto (d6)"), [["lanza (d8)", "d8"], ["arco corto (d6)", "d6"]]);
	assert.deepEqual(attacks("claws (1d8+1d8, blast), beak (1d10)"), [["claws (1d8+1d8, blast)", "1d8+1d8"], ["beak (1d10)", "1d10"]]);
});

test("keeps text whole when there is nothing to split", () => {
	assert.deepEqual(attacks("sword and shield (1d6, bulky)"), [["sword and shield (1d6, bulky)", "1d6"]]);
	assert.deepEqual(attacks("sword (1d6 or 1d8)"), [["sword (1d6 or 1d8)", "1d6", "1d8"]]);
	assert.deepEqual(attacks("no dice, here"), [["no dice, here"]]);
	const text = "a (1d6), b (d8) or c (1d4), end";
	assert.equal(splitDiceText(text).map((s) => s.label + s.separator).join(""), text);
});

test("joined dice keep the highest, NdM sums, modifiers add", () => {
	assert.deepEqual(parseFormula("d8+1d8"), { dice: ["1d8", "1d8"], modifier: 0 });
	assert.deepEqual(parseFormula("2d6"), { dice: ["2d6"], modifier: 0 });
	assert.deepEqual(parseFormula("1d6+1"), { dice: ["1d6"], modifier: 1 });
	assert.deepEqual(parseFormula("1d6-1"), { dice: ["1d6"], modifier: -1 });
	assert.equal(combineRolls([3, 7], 0), 7);
	assert.equal(combineRolls([4], 1), 5);
	assert.equal(rollDice("3d6", () => 0.99), 18);
	assert.equal(rollDice("3d6", () => 0), 3);
});

test("damage past 0 HP goes to STR and asks for a save, without a scar", () => {
	assert.deepEqual(applyDamage({ hp: 3, str: 10, armor: 0 }, 5), {
		absorbed: 0, hp: 0, hpLost: 3, str: 8, strLost: 2, scar: null, criticalSave: true, dead: false,
	});
});

test("a scar needs the hit to land exactly on 0 HP", () => {
	assert.equal(applyDamage({ hp: 3, str: 10, armor: 0 }, 3).scar, 3);
	assert.equal(applyDamage({ hp: 3, str: 10, armor: 2 }, 5).scar, 3);
	assert.equal(applyDamage({ hp: 4, str: 10, armor: 0 }, 3).scar, null);
	const atZero = applyDamage({ hp: 0, str: 10, armor: 0 }, 1);
	assert.equal(atZero.scar, null);
	assert.equal(atZero.criticalSave, true);
});

test("armor is subtracted first and capped at 3", () => {
	const capped = applyDamage({ hp: 6, str: 10, armor: 5 }, 5);
	assert.equal(capped.absorbed, 3);
	assert.equal(capped.hp, 4);
	const blocked = applyDamage({ hp: 0, str: 10, armor: 2 }, 1);
	assert.deepEqual([blocked.absorbed, blocked.str, blocked.scar, blocked.criticalSave], [1, 10, null, false]);
});

test("STR 0 is death, not a save", () => {
	const r = applyDamage({ hp: 1, str: 2, armor: 0 }, 9);
	assert.deepEqual([r.hp, r.str, r.strLost, r.dead, r.criticalSave], [0, 0, 2, true, false]);
});

test("armor is the best base plus the bonuses, up to 3", () => {
	const items = (...armor: [number, boolean?][]) => armor.map(([value, bonus]) => ({ armor: { value, bonus }, extraSlots: 0 }));
	assert.equal(armorFromItems([]), 0);
	assert.equal(armorFromItems([{ armor: null, extraSlots: 0 }]), 0);
	assert.equal(armorFromItems(items([1], [2])), 2);
	assert.equal(armorFromItems(items([1], [1, true])), 2);
	assert.equal(armorFromItems(items([1, true], [1, true])), 2);
	assert.equal(armorFromItems(items([3], [1, true])), 3);
	const destrier = { armor: { value: 1 }, extraSlots: 2 };
	assert.equal(armorFromItems([destrier, ...items([1, true])]), 1);
});

test("a save succeeds with the attribute or less, and 1 and 20 don't look at it", () => {
	assert.deepEqual([10, 11].map((roll) => saveSucceeds(roll, 10)), [true, false]);
	assert.equal(saveSucceeds(1, 0), true);
	assert.equal(saveSucceeds(20, 20), false);
});

/* New characters */

/** Dice that always give the lowest (0) or the highest (0.999) result. */
const always = (n: number) => () => n;

const sources = {
	background: {
		gear: [{ gold: "3d6" }, { name: "Rope" }, { name: "Bow", fromTable: true }],
		tables: [
			{ question: "Why?", rows: [{ text: "a", gold: "20", gear: [{ name: "Hook" }] }, { text: "b", hp: "1d4", rolls: ["omen" as const] }] },
			{ question: "How?", rows: [{ text: "c", gear: [{ name: "Long bow" }] }, { text: "d", rolls: ["bond" as const] }] },
		],
	},
	traits: { hair: ["Bald", "Long"], vice: ["Lazy", "Rude"] },
	bonds: [
		{ name: "Gem", description: "", gear: [{ name: "Gem" }] },
		{ name: "Debt", description: "", gold: "5" },
	],
	omens: [{ name: "Fire", description: "" }, { name: "Flood", description: "" }],
};

test("attributes are 3d6 and two of them can be swapped", () => {
	assert.deepEqual(rollAttributes(always(0)), { fue: 3, des: 3, vol: 3 });
	assert.deepEqual(rollAttributes(always(0.999)), { fue: 18, des: 18, vol: 18 });
	assert.deepEqual(swapAttributes({ fue: 8, des: 12, vol: 10 }, "fue", "vol"), { fue: 10, des: 12, vol: 8 });
});

test("a new character gets what the background, its tables and the bond give", () => {
	const low = rollCharacter(sources, false, always(0));
	assert.deepEqual([low.hp, low.age, low.gold], [1, 12, 3 + 20]);
	assert.deepEqual(low.gear.map((g) => g.name), ["Rope", "Hook", "Long bow", "Gem"]);
	assert.deepEqual(low.traits, { hair: "Bald", vice: "Lazy" });
	assert.deepEqual([low.bonds.length, low.omen, low.secretOmens], [1, null, []]);

	const high = rollCharacter(sources, false, always(0.999));
	assert.deepEqual([high.hp, high.age, high.gold], [6 + 4, 50, 18 + 5]);
	assert.deepEqual(high.bonds.map((b) => b.name), ["Debt", "Gem"]); // two different ones
	assert.deepEqual(high.secretOmens.map((o) => o.name), ["Flood"]);
	assert.equal(high.omen, null);
});

test("only the youngest character gets an omen of their own", () => {
	assert.equal(rollCharacter(sources, true, always(0)).omen?.name, "Fire");
	const both = rollCharacter(sources, true, always(0.999));
	assert.deepEqual([both.secretOmens.map((o) => o.name), both.omen?.name], [["Flood"], "Fire"]);
});

test("a background without tables or gear is enough", () => {
	const c = rollCharacter({ ...sources, background: { tables: [] } }, false, always(0));
	assert.deepEqual([c.rows, c.gold, c.gear.map((g) => g.name)], [[], 0, ["Gem"]]);
});
