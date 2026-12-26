import type CairnPlugin from "./main";
import { asList, BackgroundTable } from "./values";

/** The background's d6 tables. */
export function renderBackgroundTables(container: HTMLElement, plugin: CairnPlugin, rollOutput: HTMLElement, tables: unknown) {
	for (const table of asList(tables) as BackgroundTable[]) {
		const box = container.createDiv({ cls: "cairn-background-table" });
		const header = box.createDiv();
		header.createEl("strong", { text: table.question });
		const btn = header.createEl("button", {
			text: "🎲",
			cls: "cairn-dice-btn",
			attr: { "aria-label": plugin.strings().dice.rollAria("1d6") },
		});
		btn.onclick = () => plugin.diceRoller.roll(rollOutput, "1d6", table.question, plugin.settings.graphicalDice);
		const list = box.createEl("ol");
		for (const row of table.rows ?? []) {
			const li = list.createEl("li");
			if (row.name) li.createEl("strong", { text: `${row.name}: ` });
			li.createSpan({ text: row.text });
		}
	}
}
