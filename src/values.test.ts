import { test } from "node:test";
import assert from "node:assert/strict";
import { getStrings } from "./i18n";
import { armorText, attackTexts, damageText, gearTexts, qualityTexts, readArmor, readExtraSlots, readQualities, readUses, usesText } from "./values";

const en = getStrings("en");
const es = getStrings("es");

test("armor: +1 is a bonus, 1 is not", () => {
	for (const v of [1, "1", "1 (Shield)", { value: 1 }]) assert.deepEqual(readArmor(v), { value: 1 });
	for (const v of ["+1", " + 1", { value: 1, bonus: true }]) assert.deepEqual(readArmor(v), { value: 1, bonus: true });
	for (const v of ["", undefined, null, "none"]) assert.equal(readArmor(v), null);
	assert.equal(armorText({ value: 1, bonus: true }), "+1");
	assert.equal(armorText({ value: 2 }), "2");
	assert.equal(armorText("Heavy (2)"), "Heavy (2)");
});

test("uses as a number, as text in any language or structured", () => {
	for (const v of [3, "3", "3 uses", "3 usos", { count: 3, unit: "use" }]) assert.deepEqual(readUses(v), { count: 3, unit: "use" });
	for (const v of ["2 charges", "2 cargas"]) assert.deepEqual(readUses(v), { count: 2, unit: "charge" });
	for (const v of ["", undefined, 0]) assert.equal(readUses(v), null);
	assert.equal(usesText({ count: 1, unit: "charge" }, es), "1 carga");
	assert.equal(usesText({ count: 3, unit: "use" }, en), "3 uses");
	assert.equal(usesText(3, en), "3");
});

test("qualities in any language, and extra slots written as a quality", () => {
	assert.deepEqual(readQualities(["Voluminosa", "Reliquia"]), ["bulky", "relic"]);
	assert.deepEqual(readQualities("Insignificant"), ["petty"]);
	assert.deepEqual(readQualities(["petty"]), ["petty"]);
	assert.deepEqual(readQualities(undefined), []);
	assert.deepEqual(qualityTexts(["bulky", "Cursed"], es), ["Voluminoso", "Cursed"]);
	assert.equal(readExtraSlots({ quality: ["+4 espacios", "Lento"] }), 4);
	assert.equal(readExtraSlots({ extraSlots: 6 }), 6);
	assert.equal(readExtraSlots({ quality: ["Bulky"] }), 0);
});

test("damage, attacks and gear as text", () => {
	assert.equal(damageText({ dice: ["1d6", "1d6"] }, en), "1d6+1d6");
	assert.equal(damageText({ dice: ["1d12"], blast: true }, es), "1d12 (estallido)");
	assert.equal(damageText({ dice: [], flat: 4, stat: "fue" }, en), "4 (to STR)");
	assert.equal(damageText("1d8 (my way)", en), "1d8 (my way)");
	const attacks = [
		{ name: "spear", dice: ["1d8"] },
		{ name: "short bow", dice: ["1d6"], or: true },
		"Bite (1d6)",
	];
	assert.deepEqual(attackTexts(attacks, en), ["spear (1d8) or short bow (1d6)", "Bite (1d6)"]);
	const gear = [
		{ gold: "3d6" },
		{ name: "Helmet", armor: { value: 1, bonus: true }, note: "dim", uses: { count: 6, unit: "use" } },
		{ name: "Lantern" },
		{ name: "Trap", damage: { dice: [], flat: 4, stat: "fue" } },
		"Sack of flour (Bulky)",
	];
	assert.deepEqual(gearTexts(gear, en), ["3d6 Gold Pieces", "Helmet (+1 Armor, dim, 6 uses)", "Lantern", "Trap (4 to STR)", "Sack of flour (Bulky)"]);
});
