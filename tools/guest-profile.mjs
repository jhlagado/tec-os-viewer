// Check the passive observer's complete ROM, symbol map and opcode binding.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const profile = JSON.parse(readFileSync(new URL('../src/guest-profile.json', import.meta.url)));
export function checkGuestProfile() {
  const raw = readFileSync(new URL('../tec-os/dist/tecos.d8.json', import.meta.url));
  const rom = readFileSync(new URL('../tec-os/dist/tecos.rom', import.meta.url));
  const symbols = Object.fromEntries(JSON.parse(raw).symbols
    .filter(s => typeof (s.address ?? s.value) === 'number')
    .map(s => [s.name.toUpperCase(), s.address ?? s.value]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  if (sha(raw) !== profile.d8 || sha(rom) !== profile.rom || sha(JSON.stringify(symbols)) !== profile.symbolMap) throw Error('guest observer ROM or symbol binding differs');
  for (const span of profile.spans) {
    const at = symbols[span.symbol] + span.offset - 0xc000;
    if (rom.subarray(at, at + span.bytes.length / 2).toString('hex') !== span.bytes) throw Error(`guest observer span differs: ${span.symbol}`);
  }
}

// node tools/guest-profile.mjs --rebind: after a new Tecos pin, bind the
// profile to tec-os/dist's ROM and map. Each span keeps its symbol, offset
// and length and takes the new ROM's bytes there. The bytes that changed are
// printed: check that each is part of an address operand (a call, jump or
// load target), not an opcode, before committing the result.
if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--rebind')) {
  const { writeFileSync } = await import('node:fs');
  const raw = readFileSync(new URL('../tec-os/dist/tecos.d8.json', import.meta.url));
  const rom = readFileSync(new URL('../tec-os/dist/tecos.rom', import.meta.url));
  const symbols = Object.fromEntries(JSON.parse(raw).symbols
    .filter(s => typeof (s.address ?? s.value) === 'number')
    .map(s => [s.name.toUpperCase(), s.address ?? s.value]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  const next = { ...profile, rom: sha(rom), d8: sha(raw), symbolMap: sha(JSON.stringify(symbols)) };
  next.spans = profile.spans.map(span => {
    const at = symbols[span.symbol] + span.offset - 0xc000;
    const bytes = rom.subarray(at, at + span.bytes.length / 2).toString('hex');
    const moved = [];
    for (let i = 0; i < bytes.length; i += 2) if (bytes.slice(i, i + 2) !== span.bytes.slice(i, i + 2)) moved.push(i / 2);
    console.log(`${span.symbol}+${span.offset}: ${moved.length ? `bytes ${moved.join(', ')} changed\n  was ${span.bytes}\n  now ${bytes}` : 'unchanged'}`);
    return { ...span, bytes };
  });
  writeFileSync(new URL('../src/guest-profile.json', import.meta.url), JSON.stringify(next, null, 2) + '\n');
}
