import esbuild from "esbuild";
import process from "process";
import { builtinModules } from "node:module";
import { existsSync, mkdirSync, copyFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const banner = `/*
Cairn Companion - Obsidian plugin
Compiled automatically, do not edit directly. Edit src/main.ts

The code is under the MIT license. The Cairn 2e content is under CC BY-SA 4.0
(https://creativecommons.org/licenses/by-sa/4.0/), adapted from the Cairn 2e SRD by Yochai Gal
(https://cairnrpg.com) and its Spanish translation by La Esquina del Rol
(https://laesquinadelrol.itch.io/guia-del-jugador).
*/`;

const prod = process.argv[2] === "production";

const devOutDir = process.env.CAIRN_DEV_VAULT_PLUGIN_DIR;
const outDir = prod ? "." : devOutDir || ".";

if (!prod && devOutDir && !existsSync(devOutDir)) {
	mkdirSync(devOutDir, { recursive: true });
}
if (!prod && devOutDir) writeFileSync(`${devOutDir}/.hotreload`, ""); // enables the Hot Reload plugin

const staticAssets = ["manifest.json", "styles.css"];

const copyStaticAssets = {
	name: "copy-static-assets",
	setup(build) {
		// Watch them along with main.ts, so editing one triggers a rebuild.
		build.onLoad({ filter: /[\\/]src[\\/]main\.ts$/ }, () => ({ watchFiles: staticAssets.map((f) => resolve(f)) }));
		build.onEnd((result) => {
			if (outDir === "." || result.errors.length > 0) return;
			for (const f of staticAssets) {
				try {
					copyFileSync(f, `${outDir}/${f}`);
				} catch (e) {
					console.warn(`Couldn't copy ${f} to ${outDir}:`, e.message);
				}
			}
		});
	},
};

const context = await esbuild.context({
	banner: { js: banner },
	entryPoints: ["src/main.ts"],
	bundle: true,
	external: [
		"obsidian",
		"electron",
		"@codemirror/autocomplete",
		"@codemirror/collab",
		"@codemirror/commands",
		"@codemirror/language",
		"@codemirror/lint",
		"@codemirror/search",
		"@codemirror/state",
		"@codemirror/view",
		"@lezer/common",
		"@lezer/highlight",
		"@lezer/lr",
		...builtinModules,
	],
	format: "cjs",
	target: "es2020",
	logLevel: "info",
	sourcemap: prod ? false : "inline",
	treeShaking: true,
	outfile: `${outDir}/main.js`,
	minify: prod,
	plugins: [copyStaticAssets],
});

if (prod) {
	await context.rebuild();
	process.exit(0);
} else {
	await context.watch();
	console.log(
		outDir === "."
			? "Watching changes — compiling in the project root."
			: `Watching changes — compiling directly in: ${outDir}`
	);
}
