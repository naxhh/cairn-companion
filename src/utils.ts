export function normalize(s: string): string {
	return s.trim().toLowerCase();
}

// Quoted YAML string, with quotes and backslashes escaped.
export function yamlString(s: string): string {
	return JSON.stringify(s);
}

// Text of a note without its frontmatter or its ```cairn blocks.
export function noteBody(raw: string): string {
	return raw
		.replace(/\r\n/g, "\n")
		.replace(/^---\n[\s\S]*?\n---\n?/, "")
		.replace(/```cairn\b[\s\S]*?```/gi, "")
		.trim();
}

// Frontmatter/override values come in as `unknown`; stringify only the
// primitives that have a meaningful string form, falling back otherwise
// instead of risking "[object Object]" from a stray table/array value.
export function asString(value: unknown, fallback = ""): string {
	if (typeof value === "string") return value;
	if (typeof value === "number" || typeof value === "boolean") return String(value);
	return fallback;
}