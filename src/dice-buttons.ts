import type CairnPlugin from "./main";
import { splitDiceText } from "./rules";

export function appendAdvantageButtons(
	el: HTMLElement,
	plugin: CairnPlugin,
	rollOutput: HTMLElement,
	label: string
) {
	const s = plugin.strings();
	const advBtn = el.createEl("button", {
		text: "▲",
		cls: "cairn-dice-btn cairn-dice-adv",
		attr: { "aria-label": s.dice.advantageAria },
	});
	advBtn.onclick = (ev: MouseEvent) => {
		ev.preventDefault();
		void plugin.diceRoller.roll(rollOutput, "1d12", `${label} ${s.dice.advantageSuffix}`, plugin.settings.graphicalDice)
	};
	const disBtn = el.createEl("button", {
		text: "▼",
		cls: "cairn-dice-btn cairn-dice-dis",
		attr: { "aria-label": s.dice.disadvantageAria },
	});
	disBtn.onclick = (ev: MouseEvent) => {
		ev.preventDefault();
		void plugin.diceRoller.roll(rollOutput, "1d4", `${label} ${s.dice.disadvantageSuffix}`, plugin.settings.graphicalDice);
	};
}

export function appendTextWithDiceButton(
	el: HTMLElement,
	plugin: CairnPlugin,
	rollOutput: HTMLElement,
	text: string,
	showAdvantage = false
) {
	const s = plugin.strings();
	for (const { label, separator, formulas } of splitDiceText(text)) {
		const group = el.createSpan({ cls: "cairn-dice-group" });
		group.createSpan({ text: label });
		if (formulas.length === 0) continue;
		const buttons = group.createSpan({ cls: "cairn-dice-buttons" });
		for (const formula of formulas) {
			const btn = buttons.createEl("button", {
				text: "🎲",
				cls: "cairn-dice-btn",
				attr: { "aria-label": s.dice.rollAria(formula) },
			});
			btn.onclick = (ev: MouseEvent) => {
				ev.preventDefault();
				void plugin.diceRoller.roll(rollOutput, formula, label, plugin.settings.graphicalDice);
			};
		}
		if (showAdvantage) appendAdvantageButtons(buttons, plugin, rollOutput, label);
		if (separator) buttons.createSpan({ text: separator });
	}
}
