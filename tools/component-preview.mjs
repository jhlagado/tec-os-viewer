#!/usr/bin/env node
// Derive a TBUG/TAS preview from the Pages root at three exact commits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [basePagesCommit, tbugCommit, tasCommit, outputDir, ...extra] = process.argv.slice(2);
const commitHash = /^[0-9a-f]{40}$/;
if (extra.length || !outputDir || ![basePagesCommit, tbugCommit, tasCommit].every(commit => commitHash.test(commit))) {
  console.error('usage: node tools/component-preview.mjs <pages-commit> <tbug-commit> <tas-commit> <new-output-directory>');
  process.exit(64);
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const jsonText = data => JSON.stringify(data, null, 2) + '\n';

function replaceExactly(html, original, updated, count) {
  assert.equal(html.split(original).length - 1, count, `unexpected count for ${original}`);
  return html.replaceAll(original, () => updated);
}

const scratch = mkdtempSync(join(tmpdir(), 'tecos-preview-'));
try {
  function openCommit(repository, commit) {
    const cwd = join(scratch, repository);
    mkdirSync(cwd);
    const git = (...args) => execFileSync('git', args, { cwd, maxBuffer: 32 * 1024 * 1024 });
    git('init', '--quiet');
    git('fetch', '--quiet', '--no-tags', '--depth=1', `https://github.com/jhlagado/${repository}.git`, commit);
    assert.equal(git('rev-parse', 'FETCH_HEAD').toString().trim(), commit);
    return path => git('show', `${commit}:${path}`);
  }

  const readBase = openCommit('tec-os-viewer', basePagesCommit);
  const basePage = readBase('index.html');
  const baseInfo = JSON.parse(readBase('build-info.json'));
  assert.equal(baseInfo.publication, 'standalone-demo', 'the Pages root must be a standard Viewer build');
  const { viewerCommit, firmwareCommit } = baseInfo;
  assert.match(viewerCommit, commitHash);
  assert.match(firmwareCommit, commitHash);
  const basePageSha256 = sha256(basePage);
  assert.deepEqual(baseInfo.payloads['index.html'], { bytes: basePage.length, sha256: basePageSha256 });

  let html = basePage.toString('utf8');
  const matches = [...html.matchAll(/^  const files = (\{.*\});$/gm)];
  assert.equal(matches.length, 1, 'the Pages root must have one standalone asset map');
  const [assetMap] = matches[0];
  const assets = JSON.parse(matches[0][1]);
  const recipe = JSON.parse(Buffer.from(assets['starter.recipe.json'], 'base64'));
  assert.equal(recipe.schema, 'tecos-file-recipe-v1');
  recipe.name = 'Tecos TBUG preview';

  const components = {};
  const inputs = [
    ['tbug', tbugCommit, ['TBUG.SVC', 'TBUG.HLP']],
    ['tas', tasCommit, ['TAS.COM']],
  ];
  for (const [repository, commit, names] of inputs) {
    const readArtifact = openCommit(repository, commit);
    for (const name of names) {
      const path = `dist/${name}`;
      const file = readArtifact(path);
      assert.ok(file.length, `${name} is empty`);
      const url = `files/${name}`;
      assert.ok(Object.hasOwn(assets, url), `the base page does not carry ${name}`);
      const original = Buffer.from(assets[url], 'base64');
      const originalDigest = sha256(original);
      const entries = recipe.components.flatMap(component => component.files)
        .filter(entry => entry.name === name || entry.url === url);
      assert.ok(entries.length, `the base recipe does not place ${name}`);
      const digest = sha256(file);
      for (const entry of entries) {
        assert.equal(entry.name, name);
        assert.equal(entry.url, url);
        assert.equal(entry.bytes, original.length);
        assert.equal(entry.sha256, originalDigest);
        entry.bytes = file.length;
        entry.sha256 = digest;
      }
      assets[url] = file.toString('base64');
      components[name] = {
        repository: `jhlagado/${repository}`, commit, path, bytes: file.length, sha256: digest,
      };
    }
  }

  const recipeBytes = Buffer.from(jsonText(recipe));
  assets['starter.recipe.json'] = recipeBytes.toString('base64');
  html = replaceExactly(html, assetMap, `  const files = ${JSON.stringify(assets)};`, 1);
  html = replaceExactly(html, '<title>Tecos</title>', '<title>Tecos TBUG preview</title>', 1);
  html = replaceExactly(html, '<h1>Tecos ', '<h1>Tecos TBUG preview ', 1);
  html = replaceExactly(html, '</h1>', '</h1>\n'
    + `      <p>Preview card: TBUG <code>${tbugCommit.slice(0, 7)}</code>, TAS <code>${tasCommit.slice(0, 7)}</code>. `
    + 'Try <code>unload</code>, <code>tas sample</code>, then <code>tbug sample</code>. '
    + '<a href="../">Open the standard Viewer</a>.</p>', 1);

  // Pages paths share an origin. A new pair of components starts with its
  // own card and preferences, while reloads of this pair keep their card.
  const storageNamespace = `tecos-preview-${tbugCommit.slice(0, 12)}-${tasCommit.slice(0, 12)}`;
  const storageCalls = [...html.matchAll(/indexedDB\.open\(([a-z_$][\w$]*),1\)/gi)];
  assert.equal(storageCalls.length, 1, 'the preview must isolate the Viewer database');
  const [storageCall, databaseName] = storageCalls[0];
  assert.ok(html.includes(`${databaseName}="tecos"`), 'the base Viewer database name changed');
  html = replaceExactly(html, storageCall, `indexedDB.open("${storageNamespace}",1)`, 1);
  for (const setting of ['width', 'display']) {
    html = replaceExactly(html, `"tecos.${setting}"`, `"${storageNamespace}.${setting}"`, 2);
  }

  const preview = Buffer.from(html);
  const info = {
    publication: 'component-preview',
    viewerCommit,
    firmwareCommit,
    basePagesCommit,
    basePageSha256,
    storageNamespace,
    components,
    starterRecipeSha256: sha256(recipeBytes),
    payloads: { 'index.html': { bytes: preview.length, sha256: sha256(preview) } },
  };
  mkdirSync(outputDir);
  writeFileSync(join(outputDir, 'index.html'), preview);
  writeFileSync(join(outputDir, 'build-info.json'), jsonText(info));
  console.log(`${outputDir}: ${preview.length} bytes, SHA-256 ${info.payloads['index.html'].sha256}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
