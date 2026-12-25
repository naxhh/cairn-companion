import { test } from "node:test";
import assert from "node:assert/strict";
import { getStrings } from "./i18n";
import { addItem, changeQty, characterArmor, changeUses, newEntries, readItem, readItems, removeItem } from "./items";
import { countSlots } from "./rules";

const catalog: Record<string, Record<string, unknown>> = {
	torch: { uses: { count: 3, unit: "use" } },
	wand: { uses: { count: 2, unit: "charge" }, quality: ["relic"] },
	sword: { damage: { dice: ["1d6"] } },
	"great sword": { damage: { dice: ["1d10"] }, quality: ["bulky"] },
	ring: { quality: ["petty"] },
	cart: { extraSlots: 4, quality: ["bulky"] },
	horse: { extraSlots: 4 },
	mail: { armor: { value: 2 }, quality: ["bulky"] },
	helm: { armor: { value: 1, bonus: true } },
};
const lookup = (name: string) => catalog[name.toLowerCase()];
const slots = (list: unknown[], fatigue = 0) => countSlots(readItems(list, lookup), fatigue);
const counts = (raw: unknown) => {
	const { qty, uses } = readItem(raw, lookup);
	return [qty, uses];
};

test("quantity takes slots, uses don't", () => {
	assert.equal(slots([{ name: "Sword", qty: 3 }]).used, 3);
	assert.equal(slots([{ name: "Torch", qty: 1, uses: 3 }]).used, 1);
	assert.equal(slots([{ name: "Torch", qty: 2, uses: 3 }]).used, 2);
	assert.equal(slots([{ name: "Great sword", qty: 2 }]).used, 4);
	assert.equal(slots([{ name: "Ring", qty: 5 }]).used, 0);
	assert.equal(slots(["Sword", "Unknown thing"]).used, 2);
	assert.equal(slots(["Sword"], 3).used, 4);
});

test("carts and mounts add slots", () => {
	assert.deepEqual(slots([{ name: "Horse", qty: 1 }, "Sword"]), { used: 1, limit: 14 });
	assert.deepEqual(slots(["Cart"]), { used: 2, limit: 14 });
});

test("armor comes from what is carried unless the note says another", () => {
	const inventory = ["Mail", { name: "Helm", qty: 2 }, { name: "Odd charm", armor: "+1" }];
	const armor = (fm: Record<string, unknown>) => characterArmor(fm, lookup);
	assert.deepEqual(armor({ inventory: ["Mail"] }), { armor: 2, fromItems: 2 });
	assert.deepEqual(armor({ armor: "", inventory: ["Mail"], insignificant: ["Helm"] }), { armor: 3, fromItems: 3 });
	assert.deepEqual(armor({ armor: 0, inventory }), { armor: 0, fromItems: 3 });
	assert.deepEqual(armor({ armor: "1", inventory: [{ name: "Helm", qty: 2 }] }), { armor: 1, fromItems: 1 });
	assert.deepEqual(armor({}), { armor: 0, fromItems: 0 });
});

test("older notes counted uses in qty", () => {
	assert.deepEqual(counts({ name: "Torch", qty: 3 }), [1, 3]);
	assert.deepEqual(counts({ name: "Torch", qty: 1 }), [1, 1]);
	assert.deepEqual(counts("Torch"), [1, 3]); // no number at all: a new one
	assert.deepEqual(counts({ name: "Sword", qty: 3 }), [3, null]);
	assert.deepEqual(counts({ name: "Unknown thing", qty: 2 }), [2, null]);
	assert.deepEqual(counts({ name: "Torch", qty: 2, uses: 1 }), [2, 1]);
	assert.deepEqual(counts({ name: "Torch", qty: 1, uses: 0 }), [1, 0]);
});

test("only the changed item is rewritten, and it keeps its other fields", () => {
	const list = ["Sword", { name: "Torch", qty: 3 }, { name: "Relic", note: "mine", quality: ["Bulky"] }];
	assert.deepEqual(changeUses(list, "torch", -1, lookup), [list[0], { name: "Torch", qty: 1, uses: 2 }, list[2]]);
	assert.deepEqual(changeQty(list, "relic", 1, lookup), [list[0], list[1], { name: "Relic", note: "mine", quality: ["Bulky"], qty: 2 }]);
	assert.deepEqual(removeItem(list, "Sword", lookup), [list[1], list[2]]);
	assert.deepEqual(changeQty(list, "Sword", -1, lookup), [list[1], list[2]]);
	assert.deepEqual(changeQty(list, "Nothing", 1, lookup), list);
	assert.equal(list.length, 3);
});

test("adding an item", () => {
	assert.deepEqual(addItem(undefined, "Torch", lookup), [{ name: "Torch", qty: 1, uses: 3 }]);
	assert.deepEqual(addItem([], "Sword", lookup), [{ name: "Sword", qty: 1 }]);
	assert.deepEqual(addItem([{ name: "Torch", qty: 1 }], "Torch", lookup), [{ name: "Torch", qty: 2, uses: 1 }]);
});

test("uses can't be recovered past the maximum", () => {
	const recover = (uses: number, name = "Torch") => changeUses([{ name, qty: 1, uses }], name, 1, lookup);
	assert.deepEqual(recover(2), [{ name: "Torch", qty: 1, uses: 3 }]);
	assert.deepEqual(recover(3), [{ name: "Torch", qty: 1, uses: 3 }]);
	assert.deepEqual(recover(5), [{ name: "Torch", qty: 1, uses: 5 }]);
	assert.deepEqual(recover(5, "Homemade"), [{ name: "Homemade", qty: 1, uses: 6 }]);
});

test("the next one is started when one runs out; the last one stays empty", () => {
	assert.deepEqual(changeUses([{ name: "Torch", qty: 2, uses: 1 }], "Torch", -1, lookup), [{ name: "Torch", qty: 1, uses: 3 }]);
	assert.deepEqual(changeUses([{ name: "Wand", qty: 1, uses: 1 }], "Wand", -1, lookup), [{ name: "Wand", qty: 1, uses: 0 }]);
	assert.deepEqual(changeUses([{ name: "Wand", qty: 1, uses: 0 }], "Wand", -1, lookup), [{ name: "Wand", qty: 1, uses: 0 }]);
});

test("fields written in the item itself", () => {
	const item = readItem({ name: "Tin crown", qty: 1, uses: 2, armor: "+1", quality: ["Voluminosa"], damage: "1d4" }, lookup);
	assert.deepEqual(item.armor, { value: 1, bonus: true });
	assert.deepEqual(item.qualities, ["bulky"]);
	assert.equal(item.damage, "1d4");
	assert.deepEqual([item.uses, item.maxUses], [2, null]);
});

test("new items only write what the catalog doesn't say", () => {
	const s = getStrings("en");
	const torch = { name: "Torch", uses: { count: 3, unit: "use" as const } };
	assert.deepEqual(newEntries([torch, { name: "Sword", damage: { dice: ["1d6"] } }, torch], lookup, s), [
		{ name: "Torch", qty: 2, uses: 3 },
		{ name: "Sword", qty: 1 },
	]);
	const helmet = { name: "Helmet", armor: { value: 1, bonus: true }, quality: ["petty" as const], note: "dim" };
	assert.deepEqual(newEntries([helmet, { name: "Sword", damage: { dice: ["1d8"] } }], lookup, s), [
		{ name: "Helmet", qty: 1, armor: "+1", quality: ["petty"], note: "dim" },
		{ name: "Sword", qty: 1, damage: "1d8" },
	]);
});
