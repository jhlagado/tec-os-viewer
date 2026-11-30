#!/usr/bin/env node
// Stage the Viewer Preview for gh-pages preview/: dist/preview/index.html,
// the standalone page that tools/page.mjs made, and
// dist/preview/build-info.json, which records what built it. Run through
// npm run preview, which builds Tecos, the bundle and the page first.
//
// Every value in build-info.json is read from the build: both commits from
// dist/build.json, the ROM's hash and ABI from dist/roms/tecos.rom, the
// storage name from src/store.mjs, and each outside component's commit and
// hash from tec-os/test/inputs.json. A clean checkout of the same commits
// gives the same bytes.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = resolve(ROOT, "dist");
const OUT = resolve(DIST, "preview");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const build = JSON.parse(readFileSync(resolve(DIST, "build.json"), "utf8"));
const page = readFileSync(resolve(DIST, "tec-os-viewer.html"));
const rom = readFileSync(resolve(DIST, "roms/tecos.rom"));
const recipe = readFileSync(resolve(DIST, "starter.recipe.json"));
const store = readFileSync(resolve(ROOT, "src/store.mjs"), "utf8");
const namespace = /const DB = "([^"]+)"/.exec(store)?.[1];
if (!namespace) throw new Error("src/store.mjs names no database");
const inputs = JSON.parse(readFileSync(resolve(ROOT, "tec-os/test/inputs.json"), "utf8")).inputs;

// The card's programs from other repositories, as the published Preview
// has listed them.
const COMPONENTS = ["TAS.COM", "TBUG.SVC", "TBUG.HLP", "TED.COM", "BAZ.COM", "BAZC.COM", "BAZC.RTL", "MON3.SVC", "MRUN.COM"];
const components = Object.fromEntries(COMPONENTS.map((name) => {
  const entry = inputs[name];
  if (!entry?.commit) throw new Error(`tec-os/test/inputs.json pins no commit for ${name}`);
  const card = readFileSync(resolve(DIST, "files", name));
  if (sha(card) !== entry.sha256) throw new Error(`dist/files/${name} isn't the file tec-os pins`);
  return [name, { commit: entry.commit, sha256: entry.sha256 }];
}));

// ABIMAJ and ABIMIN, at C006h and C007h in the ROM.
const info = {
  publication: "firmware-preview",
  viewerCommit: build.viewer.commit,
  firmwareCommit: build.tecos.commit,
  firmwareAbi: rom[6],
  firmwareAbiMinor: rom[7],
  firmwareSha256: sha(rom),
  storageNamespace: namespace,
  components,
  starterRecipeSha256: sha(recipe),
  payloads: { "index.html": { bytes: page.length, sha256: sha(page) } },
};
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, "index.html"), page);
writeFileSync(resolve(OUT, "build-info.json"), `${JSON.stringify(info, null, 2)}\n`);
console.log(`dist/preview: index.html ${page.length} bytes, sha256 ${sha(page)}`);
