import type { CairnStrings } from "./i18n";
import { combineRolls, parseFormula, rollDice, saveSucceeds } from "./rules";

/**
 * External dice roller API. Based on the TTRPG-Community dice-roller plugin
 */
interface DiceRollerProvider {
	getRoller(formula: string): DiceRollerApi;
}

interface DiceRollerApi {
	roll(render?: boolean): Promise<number | string>;
	rollSync(): number | string;
}

declare global {
	interface Window {
		DiceRoller?: DiceRollerProvider;
	}
}


export class DiceRoller {
	private fallbackRoller: FallbackDiceRollerProvider = new FallbackDiceRollerProvider();

	// Checked on every roll: Dice Roller may load after this plugin.
	private get roller(): DiceRollerProvider {
		return this.hasRollerPlugin() ? window.DiceRoller! : this.fallbackRoller;
	}

	hasRollerPlugin(): boolean {
		return (typeof window.DiceRoller?.getRoller === 'function');
	}

	rollAndGet(formula: string): number {
		const { dice, modifier } = parseFormula(formula);
		return combineRolls(dice.map((d) => Number(this.roller.getRoller(d).rollSync())), modifier);
	}

	async roll(outputEl: HTMLElement, formula: string, label?: string, graphical = false) {
		outputEl.empty();
		outputEl.addClass("cairn-roll-output-active");
		
		try {
			// One roller per dice term: the Dice Roller plugin would add d8+d8 up.
			const { dice, modifier } = parseFormula(formula);
			const rolls: number[] = [];
			for (const d of dice) rolls.push(Number(await this.roller.getRoller(d).roll(graphical)));
			const total = combineRolls(rolls, modifier);
			
			if (label) outputEl.createSpan({ text: `${label}: `, cls: "cairn-roll-label" });
			outputEl.createSpan({ text: `${formula} → ${total}` });
		} catch (e) {
			console.error("Error rolling dice:", e);
		}
	}

	/** Returns whether the save succeeded, or null if it couldn't be rolled. */
	async rollSave(
		outputEl: HTMLElement,
		statValue: number,
		label: string,
		strings: CairnStrings,
		graphical = false
	): Promise<boolean | null> {
		outputEl.empty();
		outputEl.addClass("cairn-roll-output-active");

		try {
			const roller = this.roller.getRoller("1d20");
			const total = Number(await roller.roll(graphical));
			const success = saveSucceeds(total, statValue);
			
			outputEl.createSpan({ text: `${label}: `, cls: "cairn-roll-label" });
			outputEl.createSpan({ text: String(total) });
			outputEl.createSpan({
				text: ` vs ${statValue} → ${success ? strings.dice.success : strings.dice.fail}`,
				cls: success ? "cairn-success" : "cairn-fail",
			});
			return success;
		} catch (e) {
			console.error("Error rolling save:", e);
			return null;
		}
	}
}

// A simple fallback in case the dice roller plugin is not installed.
class FallbackDiceRollerProvider implements DiceRollerProvider {
	getRoller(formula: string): DiceRollerApi {
		return new FallbackDiceRoller(formula);
	}
}

class FallbackDiceRoller implements DiceRollerApi {
	constructor(private formula: string) {}

	rollSync(): number {
		return rollDice(this.formula);
	}

	roll(): Promise<number> {
		return Promise.resolve(this.rollSync());
	}
}
