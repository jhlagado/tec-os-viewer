#!/usr/bin/env node
// Boot the exact preview HTML and check the TBUG and TAS pair.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fromTecos } from '../test/lib/root.mjs';

const [directory, ...extra] = process.argv.slice(2);
if (!directory || extra.length) {
  console.error('usage: node tools/smoke-component-preview.mjs <preview-directory>');
  process.exit(64);
}
const preview = readFileSync(join(directory, 'preview/index.html'));
const metadata = readFileSync(join(directory, 'preview/build-info.json'));
const legacy = readFileSync(join(directory, 'tbg-preview/index.html'));
assert.deepEqual(metadata, readFileSync(join(directory, 'tbg-preview/build-info.json')));
const info = JSON.parse(metadata);
assert.equal(info.publication, 'component-preview');
assert.deepEqual(info.payloads['index.html'], {
  bytes: preview.length, sha256: createHash('sha256').update(preview).digest('hex'),
});
const outside = [];
const rootPath = '/tec-os-viewer/';
const previewPath = rootPath + 'preview/';
const legacyPath = rootPath + 'tbg-preview/';
const server = createServer((request, response) => {
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (request.url === previewPath) response.end(preview);
  else if (request.url === legacyPath) response.end(legacy);
  else if (request.url === rootPath) response.end('<title>Standard Viewer storage seed</title>');
  else {
    outside.push(request.url);
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await fromTecos('playwright').chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    if ([rootPath, previewPath, legacyPath].some(path => url === origin + path)) return route.continue();
    if (url !== origin + '/favicon.ico') outside.push(url);
    return route.abort();
  });
  await page.goto(origin + rootPath);
  await page.evaluate(async () => {
    localStorage.setItem('tecos.width', '80');
    localStorage.setItem('tecos.display', 'glcd');
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('tecos', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('cards');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('cards', 'readwrite');
    tx.objectStore('cards').put(Uint8Array.of(11, 22, 33).buffer, 'current');
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto(origin + legacyPath, { waitUntil: 'commit' });
  await page.waitForURL(origin + previewPath);
  assert.equal(await page.title(), 'Tecos component preview');
  const prompt = () => page.waitForFunction(() => /^A(:[A-Z0-9]+)?>\s*$/.test(globalThis.tecos?.screen().filter(line => line.trim()).at(-1) ?? ''), null, { timeout: 20000 });
  const lcd = (text) => page.waitForFunction(expected => document.querySelector('#lcd').textContent.includes(expected), text, { timeout: 6000 });
  const enter = command => page.keyboard.type(command + '\n', { delay: 100 });
  const key = name => page.keyboard.press(name, { delay: 150 });
  await prompt();
  await page.focus('#tms');
  if (info.components['TED.COM']) {
    await enter('ted sample.asm');
    await page.waitForFunction(() => {
      const screen = globalThis.tecos.screen().join('\n');
      return /SAMPLE\.ASM/.test(screen) && /\bL1\s+C1\b/.test(screen);
    }, null, { timeout: 15000 });
    await key('Control+q');
    await prompt();
    console.log('TED opened SAMPLE.ASM at line 1 and returned to the prompt');
  }
  await enter('unload');
  await prompt();
  await enter('tas sample');
  await page.waitForFunction(() => globalThis.tecos.screen().some(line => /SAMPLE.COM written/.test(line)), null, { timeout: 20000 });
  await prompt();
  await enter('tbug sample');
  // A custom LCD glyph is exposed as U+FFFC in the Viewer's accessible text.
  await page.waitForFunction(() => /PC 0100|[→\uFFFC]0100/.test(document.querySelector('#lcd').textContent), null, { timeout: 15000 });
  await page.locator('#lcd').click();
  await key('r');
  await lcd('PC 0100');
  await key('F1');
  await lcd('HELP');
  await key('Escape');
  await key('l');
  await lcd('START');
  for (const name of ['f', 'h', 'e', 'Enter', 'Enter']) await key(name);
  await lcd('48 65 6C 6CHell');
  const storage = await page.evaluate(async () => {
    const databases = (await indexedDB.databases()).map(db => db.name);
    const old = await new Promise((resolve, reject) => {
      const request = indexedDB.open('tecos', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const saved = await new Promise((resolve, reject) => {
      const request = old.transaction('cards').objectStore('cards').get('current');
      request.onsuccess = () => resolve(Array.from(new Uint8Array(request.result)));
      request.onerror = () => reject(request.error);
    });
    old.close();
    return { databases, saved, width: localStorage.getItem('tecos.width'), display: localStorage.getItem('tecos.display') };
  });
  assert.deepEqual(storage.saved, [11, 22, 33]);
  assert.equal(storage.width, '80');
  assert.equal(storage.display, 'glcd');
  assert.ok(storage.databases.includes(info.storageNamespace));
  await page.waitForFunction(() => document.querySelector('#browserstatus').textContent === 'Saved card image in this browser', null, { timeout: 15000 });
  await page.goto(origin + legacyPath, { waitUntil: 'commit' });
  await page.waitForURL(origin + previewPath);
  await prompt();
  await page.focus('#tms');
  await enter('dir sample.com');
  await page.waitForFunction(() => globalThis.tecos.screen().some(line => /^SAMPLE\.COM\s/.test(line)), null, { timeout: 12000 });
  assert.deepEqual(errors, []);
  assert.deepEqual(outside.filter(url => url !== '/favicon.ico'), []);
  console.log(JSON.stringify({boot: 'A:SYSTEM>', assembled: 'SAMPLE.COM', debugger: 'TBUG entry, F1 and HELLO data label in Memory', storage: 'release card and preferences intact', redirect: 'legacy path opened canonical preview and reloaded the saved preview card'}));
} catch (error) {
  const page = browser.contexts()[0]?.pages()[0];
  if (page) {
    console.error(await page.evaluate(() => ({
      screen: globalThis.tecos?.screen(),
      lcd: document.querySelector('#lcd')?.textContent,
    })));
  }
  throw error;
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
