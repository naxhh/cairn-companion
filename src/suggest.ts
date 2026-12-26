import { App, Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo } from "obsidian";
import type { CairnType } from "./types";
import { TYPE_ICONS, TYPES } from "./types";
import type { CairnEntry } from "./indexer";
import type CairnPlugin from "./main";
import { yamlString } from "./utils";

// Autocomplete for "type:" and "name:" inside a ```cairn block

interface CairnSuggestion {
	value: string;
	display: string;
}

export class CairnFieldSuggest extends EditorSuggest<CairnSuggestion> {
	private field: "type" | "name" | null = null;

	constructor(app: App, private plugin: CairnPlugin) {
		super(app);
	}

	private isInsideCairnBlock(editor: Editor, cursorLine: number): boolean {
		for (let i = cursorLine - 1; i >= 0; i--) {
			const trimmed = editor.getLine(i).trim();
			if (/^`{3,}\s*cairn\s*$/i.test(trimmed)) return true;
			if (/^`{3,}/.test(trimmed)) return false;
		}
		return false;
	}

	private currentTypeInBlock(editor: Editor, cursorLine: number): CairnType | null {
		let start = 0;
		for (let i = cursorLine; i >= 0; i--) {
			const trimmed = editor.getLine(i).trim();
			if (/^`{3,}\s*cairn\s*$/i.test(trimmed)) {
				start = i + 1;
				break;
			}
			if (/^`{3,}/.test(trimmed) && i !== cursorLine) return null;
		}
		const lastLine = editor.lastLine();
		for (let i = start; i <= lastLine; i++) {
			const line = editor.getLine(i);
			if (/^`{3,}/.test(line.trim())) break;
			const m = line.match(/^\s*type\s*:\s*(.+?)\s*$/i);
			if (m) {
				const val = m[1].trim().replace(/^["']|["']$/g, "");
				if ((TYPES as string[]).includes(val)) return val as CairnType;
			}
		}
		return null;
	}

	onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
		if (!this.isInsideCairnBlock(editor, cursor.line)) return null;
		const line = editor.getLine(cursor.line);
		const m = line.match(/^(\s*)(type|name)\s*:\s*/i);
		if (!m) return null;
		const field = m[2].toLowerCase() as "type" | "name";
		const startCh = m[0].length;
		if (cursor.ch < startCh) return null;
		const typed = line.slice(startCh, cursor.ch);
		// Closed quotes: the value is done. Suggesting again would let Enter replace it.
		if (/^(["']).*\1$/.test(typed)) return null;
		this.field = field;
		return {
			start: { line: cursor.line, ch: startCh },
			end: { line: cursor.line, ch: line.length },
			// The value may be quoted (name: "Lob); selecting replaces the quotes too.
			query: typed.replace(/^["']/, ""),
		};
	}

	getSuggestions(context: EditorSuggestContext): CairnSuggestion[] {
		const query = context.query.trim().toLowerCase();
		if (this.field === "type") {
			const s = this.plugin.strings();
			return TYPES.filter(
				(t) => t.includes(query) || s.types[t].toLowerCase().includes(query)
			).map((t) => ({ value: t, display: `${TYPE_ICONS[t]} ${t} — ${s.types[t]}` }));
		}
		const type = this.currentTypeInBlock(context.editor, context.start.line);
		const pool: CairnEntry[] = type
			? this.plugin.index.list(type)
			: TYPES.flatMap((t) => this.plugin.index.list(t));
		return pool
			.filter((e) => e.name.toLowerCase().includes(query))
			.slice(0, 50)
			.map((e) => ({ value: e.name, display: type ? e.name : `${TYPE_ICONS[e.type]} ${e.name}` }));
	}

	renderSuggestion(suggestion: CairnSuggestion, el: HTMLElement): void {
		el.setText(suggestion.display);
	}

	selectSuggestion(suggestion: CairnSuggestion): void {
		if (!this.context) return;
		const { editor, start, end } = this.context;
		const value = this.field === "name" ? yamlString(suggestion.value) : suggestion.value;
		editor.replaceRange(value, start, end);
		editor.setCursor({ line: start.line, ch: start.ch + value.length });
	}
}
