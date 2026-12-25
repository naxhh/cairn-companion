import test from "node:test";
import assert from "node:assert/strict";
import { applyDamage, combineRolls, parseFormula, rollDice, splitDiceText } from "./rules";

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
