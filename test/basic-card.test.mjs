// The page's card carries BAZC, its
// first BASIC program and Baza's
// BOUNCE.BAS, and the demo as source:
// its BASIC volume holds BAZC.COM,
// BAZC.RTL, TIMES.BAS and BOUNCE.BAS,
// and ASM holds DEMO.ASM, Tecos's
// programs/DEMO.ASM as CP/M text, and
// no DEMO.COM.
// In the page's machine, PICO9918 at
// 40 columns, BAZC TIMES builds
// TIMES.COM, its spinner turning while
// it compiles, and TIMES runs it back
// to the prompt; BAZC BOUNCE builds
// BOUNCE, which takes Graphics I with
// the ROM's font, glyph by glyph from
// service 17,
// its title and its sprites, moves the
// ship on W/A/S/D taps and on the arrow
// keys as the page sends them from the
// screen, the matrix's own arrow keys
// through the page's key queue, and
// gives the console back on Q; TAS DEMO
// builds DEMO.COM and DEMO runs it
// until a key; and DEL erases a file
// as ERA does. A card whose SHELL.SVC
// was taken off, which keeps today's
// MON3.SVC and so isn't upgraded,
// boots to the ROM's bare prompt,
// A:SYSTEM>, which
// refuses DEL and takes DIR!TYPE as one
// word.
// Tecos holds a program's writes in
// its cache: the drive it is logged on
// is written behind, and the others'
// data writes wait for the next flush
// point. Whenever Tecos waits for a
// key, every drive is on the card.
// A program's close puts its pages in
// the card image, which the page saves,
// by the time the prompt shows; and a
// record a program writes into a file's
// existing block is in the image while
// the program waits for a key at BDOS
// 1, logged on A: and logged on B:.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { assembleProgram } from "../tec-os/tools/lib/assemble.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { findVolume, parseContainer, volumePayload } from "../tec-os/tools/lib/container.mjs";
import { CpmVolume } from "../tec-os/tools/lib/cpmfs.mjs";
import { fontBytes } from "../tec-os/tools/lib/font.mjs";
import { keyInput, pumpKeys } from "../src/keys.mjs";
import { card, power, recipe, recipeOn } from "./lib/page.mjs";
import { ROOT } from "./lib/root.mjs";

const LIMIT = 400_000_000; // Per-step cycle limit.
const FILES = ["BAZC.COM", "BAZC.RTL", "TIMES.BAS", "BOUNCE.BAS", "DEMO.ASM"];

/** A: on IMAGE. */
function driveA(image) {
  const v = findVolume(parseContainer(image), "A");
  return new CpmVolume(volumePayload(image, v), v.g, { readOnly: false });
}

/** Drive LETTER's volume on IMAGE, writable. */
function volumeOf(image, letter) {
  const v = findVolume(parseContainer(image), letter);
  return new CpmVolume(volumePayload(image, v), v.g, { readOnly: false });
}

/** A:'s file names on IMAGE. */
const names = (image) => driveA(image).list().map((f) => f.name);

/** Type S, each key when asked, then run until M waits with nothing queued and DONE holds. */
function keys(m, s, what, done) {
  m.enqueueInput(s, "matrix");
  m.runUntilChecked(() => (m.pumpInput(), !m.pending?.length && m.waitingForInput() && done()), LIMIT, what);
}

test("the page's card holds BAZC.COM, BAZC.RTL, TIMES.BAS, BOUNCE.BAS and DEMO.ASM on the BASIC and ASM volumes", async () => {
  const declared = recipe().components.flatMap((c) => c.files.map((f) => f.name));
  for (const name of FILES) assert.ok(declared.includes(name), `${name} in the starter recipe`);
  const image = await card(recipeOn("BASIC")), asm = await card(recipeOn("ASM"));
  const onA = names(image), onAsm = names(asm);
  for (const name of FILES.slice(0, 4)) assert.ok(onA.includes(name), `${name} on BASIC`);
  assert.ok(onAsm.includes("DEMO.ASM"), "DEMO.ASM on ASM");
  const source = Buffer.from(readFileSync(resolve(ROOT, "tec-os/programs/DEMO.ASM"), "utf8").replace(/\n/g, "\r\n") + "\x1a", "latin1");
  const demo = Buffer.from(driveA(asm).read("DEMO.ASM"));
  assert.deepEqual(demo.subarray(0, source.length), source, "DEMO.ASM is the demo's source as CP/M text");
  assert.ok(!declared.includes("DEMO.COM") && !onAsm.includes("DEMO.COM"), "no DEMO.COM: TAS DEMO makes it");
});

test("in the page's machine, BAZC TIMES builds TIMES and TIMES runs to the prompt", { timeout: 600_000 }, async () => {
  const image = await card(recipeOn("BASIC"));
  const m = power(image, "pico", 40);
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:BASIC>"), LIMIT, "the prompt");
  let mark = m.output.length;
  keys(m, "bazc times\r", "BAZC's build", () => /COM written\r\n/.test(m.text(mark)) && m.ready());
  assert.match(m.text(mark), /^bazc times\r\r\n(?:[|\/\\-]\x08)+COM written\r\n/, "BAZC's spinner, each mark then a backspace, then COM written");
  mark = m.output.length;
  keys(m, "times\r", "TIMES's first question", () => /WHAT IS YOUR NAME\? $/.test(m.text(mark)));
  keys(m, "TEC\r", "TIMES's second question", () => /PICK A NUMBER, 1 TO 12\? $/.test(m.text(mark)));
  keys(m, "7\r", "the table and the prompt", () => m.ready() && m.text(mark).endsWith("A:BASIC>"));
  const run = m.text(mark);
  assert.match(run, /HI, TEC\.\r\n/);
  assert.match(run, /THE 7 TIMES TABLE:\r\n/);
  assert.match(run, /THEY ADD UP TO 546 \r\n/);
  assert.match(run, /GOODBYE, TEC!\r\n/);
  assert.ok(names(image).includes("TIMES.COM"), "TIMES.COM on A:");
  assert.deepEqual(m.violations, []);
});

test("in the page's machine, BAZC BOUNCE builds BOUNCE, which takes Graphics I with sprites, moves the ship on taps and on the page's arrow keys and gives the prompt back on Q", { timeout: 900_000 }, async () => {
  const image = await card(recipeOn("BASIC"));
  const m = power(image, "pico", 40);
  const vdp = () => m.tec1g.state.display.tms9918.stateSnapshot();
  const registers = () => Array.from(vdp().registers.slice(0, 8));
  const sprites = () => Array.from(vdp().vram.slice(0x1b00, 0x1b18));
  const run = (cycles) => {
    const end = m.cycles + cycles;
    m.runUntil(() => m.cycles >= end, cycles + 1_000_000, "BOUNCE running");
  };
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:BASIC>"), LIMIT, "the prompt");
  const console40 = registers();
  let mark = m.output.length;
  keys(m, "bazc bounce\r", "BAZC's build", () => /COM written\r\n/.test(m.text(mark)) && m.ready());
  assert.ok(names(image).includes("BOUNCE.COM"), "BOUNCE.COM on A:");
  m.enqueueInput("bounce\r", "matrix");
  m.runUntil(() => (m.pumpInput(), !m.pending?.length), 50_000_000, "the command line");
  run(150_000_000);
  assert.deepEqual(registers(), [0, 0xc2, 6, 0x80, 0, 0x36, 7, 1], "Graphics I with 16 x 16 sprites");
  const vram = vdp().vram;
  assert.deepEqual(Array.from(vram.slice(0x100, 0x400)), Array.from(fontBytes(resolve(ROOT, "tec-os"))), "the ROM's font at 0100h, glyph by glyph through service 17");
  const title = " BAZ BASIC ON THE PICO9918 ";
  assert.equal(Buffer.from(vram.slice(0x1802, 0x1802 + title.length)).toString("latin1"), title, "the title in the name table");
  const first = sprites();
  assert.deepEqual([2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 20].map((i) => first[i]), [0, 8, 0, 3, 0, 7, 0, 13, 4, 15, 208], "four balls, the ship and the table's end");
  assert.deepEqual([first[16], first[17]], [150, 120], "the ship at Y 150, X 120");
  for (const k of "DDDDAAWWWS") {
    m.typeMatrix(k);
    run(20_000_000);
  }
  const moved = sprites();
  assert.deepEqual([moved[16], moved[17]], [150 - 18 + 6, 120 + 24 - 12], "the ship after DDDD AA WWW S");
  assert.notDeepEqual(moved.slice(0, 16), first.slice(0, 16), "the balls move");
  const ship = () => sprites().slice(16, 18);
  for (const [key, code, dy, dx] of [["ArrowLeft", "\x05", 0, -6], ["ArrowRight", "\x06", 0, 6], ["ArrowUp", "\x03", -6, 0], ["ArrowDown", "\x04", 6, 0]]) {
    const input = keyInput({ key, ctrlKey: false, metaKey: false, altKey: false }, true);
    assert.deepEqual(input, { text: code, via: "matrix" }, `${key} on the screen is the matrix's own arrow key`);
    const [y, x] = ship();
    m.enqueueInput(input.text, input.via);
    m.runUntil(() => (pumpKeys(m), !m.pending.length), LIMIT, `${key} taken`);
    run(20_000_000);
    assert.deepEqual(ship(), [y + dy, x + dx], `the ship after ${key}`);
  }
  mark = m.output.length;
  m.typeMatrix("Q");
  m.runUntilChecked(() => m.ready() && /A:BASIC>$/.test(m.text(mark)), LIMIT, "the prompt after Q");
  assert.match(m.text(mark), /THANKS FOR PLAYING\. SCORE -?\d+ \r\n/);
  assert.deepEqual(registers(), console40, "the console's VDP mode back");
  assert.ok(m.videoConsole(), "the PICO9918 is the console again");
  assert.ok(m.screen().some((l) => /^THANKS FOR PLAYING\. SCORE/.test(l)), "the THANKS line on the console's screen");
  assert.deepEqual(m.violations, []);
});

test("in the page's machine, TAS DEMO builds DEMO.COM and DEMO runs it until a key", { timeout: 300_000 }, async () => {
  const image = await card(recipeOn("ASM"));
  const m = power(image, "pico", 40);
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:ASM>"), LIMIT, "the prompt");
  let mark = m.output.length;
  keys(m, "tas demo\r", "TAS's build", () => m.ready() && /A:ASM>$/.test(m.text(mark)));
  assert.match(m.text(mark), /DEMO\.COM written/);
  // The program Tecos's own build
  // makes from the same source.
  const built = Buffer.from(driveA(image).read("DEMO.COM"));
  const own = (await assembleProgram(resolve(ROOT, "tec-os/programs/DEMO.ASM"))).bytes;
  assert.equal(createHash("sha256").update(built.subarray(0, own.length)).digest("hex"), createHash("sha256").update(own).digest("hex"), `DEMO.COM's ${own.length} bytes, as Tecos's build makes them`);
  assert.ok(built.length - own.length < 128 && built.subarray(own.length).every((b) => b === 0 || b === 0x1a), "then only the record's padding");
  mark = m.output.length;
  keys(m, "demo\r", "the demo's loop", () => /Press any key to stop\./.test(m.text(mark)));
  const end = m.cycles + 100_000_000;
  m.runUntil(() => m.cycles >= end, 101_000_000, "the demo running");
  assert.deepEqual(Array.from(m.tec1g.state.display.tms9918.stateSnapshot().registers.slice(0, 8)), [0, 0xc2, 6, 0x80, 0, 0x36, 7, 1], "Graphics I on the PICO9918");
  assert.equal(String.fromCharCode(...m.tec1g.state.lcdCtrl.lcd.slice(0, 20)), "Tecos hardware demo ", "the LCD's first row, all 20 characters");
  m.enqueueInput(" ", "matrix");
  m.runUntilChecked(() => (m.pumpInput(), m.ready() && /Demo stopped\.\r\n[^]*A:ASM>$/.test(m.text(mark))), LIMIT, "the prompt after a key");
  assert.ok(m.videoConsole(), "the PICO9918 is the console again");
  assert.deepEqual(m.violations, []);
});

test("in the page's machine, DEL erases a file, as ERA does", { timeout: 300_000 }, async () => {
  const image = await card();
  const m = power(image, "pico", 40);
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:SYSTEM>"), LIMIT, "the prompt");
  assert.ok(names(image).includes("TIMES.BAS") && names(image).includes("SAMPLE.ASM"));
  let mark = m.output.length;
  keys(m, "del times.bas\r", "DEL", () => m.ready() && /A:SYSTEM>$/.test(m.text(mark)));
  assert.equal(m.text(mark), "del times.bas\r\r\nA:SYSTEM>", "DEL says nothing, as ERA");
  mark = m.output.length;
  keys(m, "dir times.bas\r", "DIR", () => m.ready() && /A:SYSTEM>$/.test(m.text(mark)));
  assert.match(m.text(mark), /\b0 files, /, "DIR finds no TIMES.BAS: 0 files");
  assert.ok(names(image).includes("SAMPLE.ASM"), "the other files stay");
  assert.deepEqual(m.violations, []);
});

test("in the page's machine, a card whose SHELL.SVC was taken off boots to the ROM's bare prompt, where DEL and ! are not the shell's", { timeout: 300_000 }, async () => {
  const image = await card();
  const a = driveA(image);
  a.erase("SHELL.SVC");
  a.write("STARTUP.CMD", Buffer.from("GLCD.SVC\r\n\x1a", "latin1"));
  const m = power(image, "pico", 40);
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:SYSTEM>"), LIMIT, "the prompt");
  assert.equal(Buffer.from(driveA(image).read("STARTUP.CMD", { text: true })).toString("latin1"), "CON PICO 40\n", "the page's startup file, with no SHELL.SVC line");
  let mark = m.output.length;
  keys(m, "del times.bas\r", "DEL", () => m.ready() && /A:SYSTEM>$/.test(m.text(mark)));
  assert.match(m.text(mark), /DEL\?/, "DEL is refused");
  assert.ok(names(image).includes("TIMES.BAS"), "TIMES.BAS stays");
  mark = m.output.length;
  keys(m, "dir!type times.bas\r", "DIR!TYPE", () => m.ready() && /A:SYSTEM>$/.test(m.text(mark)));
  assert.match(m.text(mark), /DIR!TYPE\?/, "the line is one word");
  assert.deepEqual(m.violations, []);
});

test("in the page's machine, a native program closes sixteen pages onto A: before the prompt", { timeout: 300_000 }, async () => {
  const image = await card();
  // Make the tail's file, write 32 sequential records from 0200h, close, return.
  const code = [0x11,0x5c,0,0x0e,22,0xcd,5,0,0x21,0,2,0x06,32,
    0xc5,0xe5,0xeb,0x0e,26,0xcd,5,0,0x11,0x5c,0,0x0e,21,0xcd,5,0,
    0xe1,0x11,0x80,0,0x19,0xc1,0x10,0xe8,0x11,0x5c,0,0x0e,16,0xcd,5,0,0xc9];
  const writer = new Uint8Array(0x1100);writer.set(code);
  const byte = a => (a * 7) & 0xff;
  for (let i=0;i<4096;i++) writer[0x100+i]=byte(0x200+i);
  driveA(image).write("WRITE16.COM",writer);
  const m = power(image,"pico",40);
  m.runUntilChecked(()=>m.ready()&&m.screen().some(l=>l.trimEnd()==="A:SYSTEM>"),LIMIT,"the prompt");
  m.command("WRITE16 X.COM");
  const saved=driveA(image).read("X.COM");
  assert.equal(saved.length,4096,"16 pages");
  assert.ok(saved.every((b,i)=>b===byte(0x200+i)),"all pages' bytes");
  assert.deepEqual(m.violations,[]);
});

/**
 * Run W TIMES.BAS on DRIVE, logged there,
 * with TIMES.BAS on that drive: W opens
 * the file named in its tail, sets the
 * DMA to 0200h, writes record 0 at
 * random, waits for a key at BDOS 1 and
 * returns. The card image must hold the
 * new record while W waits, and at the
 * prompt.
 */
async function recordAtKeyWait(drive) {
  const image = await card();
  const code = [
    0x11, 0x5c, 0x00, 0x0e, 0x0f, 0xcd, 0x05, 0x00,
    0x11, 0x00, 0x02, 0x0e, 0x1a, 0xcd, 0x05, 0x00,
    0xaf, 0x32, 0x7d, 0x00, 0x32, 0x7e, 0x00, 0x32, 0x7f, 0x00,
    0x11, 0x5c, 0x00, 0x0e, 0x22, 0xcd, 0x05, 0x00,
    0x0e, 0x01, 0xcd, 0x05, 0x00, 0xc9,
  ];
  const record = Array.from({ length: 128 }, (_, i) => 0x41 + (i % 26));
  const com = new Uint8Array(0x180);
  com.set(code);
  com.set(record, 0x100);
  driveA(image).write("W.COM", com);
  const on = volumeOf(image, drive);
  if (drive !== "A") on.write("TIMES.BAS", driveA(image).read("TIMES.BAS"));
  const m = power(image, "pico", 40);
  m.runUntilChecked(() => m.ready() && m.screen().some((l) => l.trimEnd() === "A:SYSTEM>"), LIMIT, "the prompt");
  const prompt = new RegExp(`${drive}:[A-Z]+>$`);
  if (drive !== "A") m.command(`${drive}:`, { prompt });
  const first = () => Array.from(volumeOf(image, drive).read("TIMES.BAS").subarray(0, 128));
  assert.notDeepEqual(first(), record, "TIMES.BAS's first record before");
  m.type("W TIMES.BAS\r");
  const fncin = m.sym("FNCIN");
  let entered = false;
  m.runUntil(() => (entered ||= m.pc === fncin, entered && m.waitingForInput()), LIMIT, "the program's BDOS 1");
  assert.deepEqual(first(), record, "the new record in the card image while the program waits");
  const mark = m.output.length;
  m.type("x");
  m.runUntil(() => m.ready() && prompt.test(m.text(mark)), LIMIT, "the prompt");
  assert.deepEqual(first(), record, "and at the prompt");
  assert.deepEqual(m.violations, []);
}

test("in the page's machine, a record a program writes into an existing block of A: is in the card image while the program waits at BDOS 1", { timeout: 300_000 }, () => recordAtKeyWait("A"));

test("in the page's machine, logged on B:, which is then the drive written behind, a record a program writes into a file there is in the card image while the program waits at BDOS 1", { timeout: 300_000 }, () => recordAtKeyWait("B"));

// Verify the actual Viewer recipe, rather than a separately constructed disk.
test("Viewer Caverns disk includes BASIC source only, compiles identically and runs at 80 columns", { timeout: 600_000 }, async () => {
  const image = await card(recipeOn("BASIC")), a = driveA(image);
  for (const name of ["CAVERNS.BAS", "CAVERNS.TXT"]) assert.ok(names(image).includes(name));
  assert.ok(!names(image).includes("CAVASM.COM"), "assembly comparison stays development-only");
  assert.ok(!names(image).includes("CAVERNS.COM"), "user compiles the source");
  const expected = JSON.parse(readFileSync(new URL("../tec-os/test/caverns-basic.json", import.meta.url))).comSha256;
  const m = power(image, "pico", 80);
  m.runUntilChecked(() => m.ready(), LIMIT, "Viewer shell");
  keys(m, "bazc caverns\r", "Viewer native Caverns rebuild", () => m.ready());
  assert.match(m.text(), /COM written/);
  assert.equal(createHash("sha256").update(a.read("CAVERNS.COM")).digest("hex"), expected);
  keys(m, "caverns\r", "Viewer Caverns launch", () => m.text().endsWith("? "));
  assert.match(m.text(), /Bring treasure home/);
  keys(m, "quit\r", "Viewer game quit", () => m.text().endsWith("? ") && /Another adventure/.test(m.text()));
  keys(m, "n\r", "Viewer return to shell", () => m.ready());
  assert.deepEqual(m.violations, []);
});
