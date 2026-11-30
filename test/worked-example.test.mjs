// Build and run SAMPLE
// at the prompt on PICO9918, width 80.
// Edit its greeting in TED, then build
// with F9 and run with F5, Fn+9 and
// Fn+5 on the matrix. Check the edited
// output in the emulator.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { findVolume, parseContainer, volumePayload } from "../tec-os/tools/lib/container.mjs";
import { CpmVolume } from "../tec-os/tools/lib/cpmfs.mjs";
import { ROOT } from "./lib/root.mjs";
import { card, power } from "./lib/page.mjs";

const LIMIT = 400_000_000; // Per-step cycle limit.
const RIGHT = "\x1b[C"; // TED cursor-right sequence.

/**
 * Queue matrix input and run until idle
 * with no queued keys and done() true.
 * Space calls to done() by at least
 * EVERY cycles. Check only when input
 * has drained and the machine waits.
 * LIMIT bounds the whole step.
 */
const EVERY = 20_000;
function keys(m, s, what, done = () => true) {
  m.enqueueInput(s, "matrix");
  let next = 0;
  const settled = () => {
    m.pumpInput();
    if (m.pending?.length || !m.waitingForInput() || m.cycles < next) return false;
    next = m.cycles + EVERY;
    return done();
  };
  try {
    m.runUntil(settled, LIMIT, what);
  } catch {
    throw new Error(`${what}: not within ${LIMIT} cycles, ${m.pending?.length ?? 0} keys unread\n${m.screen().filter((l) => l.trim()).join("\n")}`);
  }
}

/**
 * Press Fn with digit D on M's matrix,
 * as the TEC-1G's F-keys are, and let
 * go once Tecos's scan has it in
 * KBLAST. Fn is row 0 column 2; the
 * digits are keys 13h to 1Ch.
 */
function fn(m, d) {
  const key = 0x13 + d, kblast = m.sym("KBLAST");
  m.tec1g.applyMatrixKey(0, 2, true);
  m.tec1g.applyMatrixKey(key >> 3, key & 7, true);
  m.runUntil(() => m.read(kblast) === key, LIMIT, `Fn+${d}`);
  m.tec1g.applyMatrixKey(key >> 3, key & 7, false);
  m.tec1g.applyMatrixKey(0, 2, false);
}

/**
 * Check delivered source bytes and TED
 * coordinates. Preserve carriage-return/
 * line-feed pairs, the end-of-file byte
 * and zero record padding.
 */
function samplePosition(image) {
  const source = readFileSync(resolve(ROOT, "tec-os/programs/SAMPLE.ASM"), "utf8");
  const expected = Buffer.from(source.replace(/\n/g, "\r\n") + "\x1a", "latin1");
  const v = findVolume(parseContainer(image), "A");
  const bytes = Buffer.from(new CpmVolume(volumePayload(image, v), v.g).read("SAMPLE.ASM"));
  const padded = Buffer.alloc(Math.ceil(expected.length / 128) * 128);
  expected.copy(padded);
  assert.deepEqual(bytes, padded, "card source equals pinned source with CRLF, EOF and zero record padding");
  const lines = bytes.subarray(0, bytes.indexOf(0x1a)).toString("latin1").split("\r\n");
  const line = lines.findIndex((l) => l === 'HELLO:    DB    "Hello from Tecos."') + 1;
  assert.equal(line, 189, "the pinned greeting line"); // 193 before DIGTONE.INC left SAMPLE at ABI 6.2
  const text = lines[line - 1];
  assert.equal(text.indexOf("Hello") + 1, 18, "the pinned greeting text column");
  assert.ok(!text.includes("\t"), "the compact greeting has no tabs to expand");
  const insertAt = text.indexOf("Tecos.");
  assert.equal(insertAt, 28, "the pinned insertion offset");
  return { line, insertAt, cursor: `L${line} C${insertAt + "the ".length + 1}`,
    edited: text.slice(0, insertAt) + "the " + text.slice(insertAt) };
}

test("the card's compact source has the qualified bytes and greeting coordinates", async (t) => {
  const position = samplePosition(await card());
  assert.equal(position.cursor, "L189 C33");
  t.diagnostic(JSON.stringify(position));
});

test("the page's card builds and runs SAMPLE at the prompt, and again from TED with its hello line edited", { timeout: 300_000 }, async () => {
  const image = await card();
  const m = power(image, "pico", 80);
  const screen = () => m.screen().map((l) => l.trimEnd());
  m.runUntilChecked(() => m.ready() && screen().some((l) => l === "A:SYSTEM>"), LIMIT, "the prompt");

  keys(m, "tas sample\r", "TAS's build", () => m.ready() && screen().some((l) => /^SAMPLE\.COM written/.test(l)));
  keys(m, "sample\r", "SAMPLE's run", () => m.ready() && screen().includes("Back to the prompt."));
  assert.match(screen().join("\n"), /Hello from Tecos\.\nScreen: 80 by 24\nBack to the prompt\.\n\nA:SYSTEM>/);

  const { line, insertAt, cursor, edited } = samplePosition(image);
  keys(m, `ted sample.asm ${line}\r`, "TED at the hello line", () => new RegExp(`L${line} C1\\b`).test(screen()[23]));
  keys(m, `${RIGHT.repeat(insertAt)}the `, "the edit", () => new RegExp(`${cursor}\\b`).test(screen()[23]));
  assert.ok(screen().includes(edited), `the edited line:\n${screen().join("\n")}`);
  let mark = m.output.length;
  fn(m, 9);
  keys(m, "", "F9's build", () => /TED\r\n/.test(m.text(mark)) && /SAMPLE\.ASM/.test(screen()[23]));
  assert.match(m.text(mark), /SAMPLE\.COM written/);
  mark = m.output.length;
  fn(m, 5);
  keys(m, "", "F5's run", () => /Press a key/.test(m.text(mark)));
  assert.match(m.text(mark), /Hello from the Tecos\.\r\n/, "the edited line printed");
  keys(m, " ", "TED again", () => new RegExp(`${cursor}\\b`).test(screen()[23]));
  keys(m, "\x11", "the prompt", () => m.text(mark).endsWith("A:SYSTEM>"));
  assert.deepEqual(m.violations, []);
});
