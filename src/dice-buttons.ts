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
	for (const { text: segment, label, formulas } of splitDiceText(text)) {
		el.createSpan({ text: segment });
		for (const formula of formulas) {
			const btn = el.createEl("button", {
				text: "🎲",
				cls: "cairn-dice-btn",
				attr: { "aria-label": s.dice.rollAria(formula) },
			});
			btn.onclick = (ev: MouseEvent) => {
				ev.preventDefault();
				void plugin.diceRoller.roll(rollOutput, formula, label, plugin.settings.graphicalDice);
			};
		}
		if (showAdvantage && formulas.length > 0) appendAdvantageButtons(el, plugin, rollOutput, label);
	}
}
