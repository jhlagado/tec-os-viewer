# Tecos viewer

A TEC-1G running Tecos in a web page, with the cards and recipes that load it: the demo system for Tecos and its programs.

[Open the live demo](https://jhlagado.github.io/tec-os-viewer/).
GitHub Pages serves the standalone build from the `gh-pages` branch. Its
[build details](https://jhlagado.github.io/tec-os-viewer/build-info.json) identify
the Viewer source and firmware pin. Changes to `main` need a new demo build
before they appear on that site.

The starter card includes Tutankhamen's Snake. At the Tecos prompt,
enter `MON3` (or `MON3.SVC`), then `LOAD SNAKE9.BIN` and `GO` at `MON3>`.
The page has one keyboard, as the TEC-1G has one matrix: arrow keys reach the
matrix keyboard from anywhere on the page but the serial pane and its controls.
Page Up, Page Down, Home and End reach the machine as Fn with an arrow (on a
Mac those keys are fn with an arrow already), which Tecos sends as
`ESC [ 5 ~`, `ESC [ 6 ~`, `ESC [ H` and `ESC [ F`; Shift with an arrow is
`ESC [ 1 ; 2` and the arrow's letter, and Shift with Tab is back-tab, `ESC [ Z`. Option (Alt) with a letter is Ctrl with it,
for the Ctrl keys macOS keeps for itself. On the matrix, Ctrl with a letter is that
letter's key held with Ctrl, as on the board, so `^C` breaks and TED's `^C` copies.
To rebuild the game, run `TAS SNAKE9 SNAKE9.BIN` from the Tecos prompt.

[Reading the source](docs/reading.md) follows page startup, the controls, card
storage and the build through their files.

New sessions use 40 columns. Saved 32, 40 or 80-column preferences are retained.
The **Columns** selector provides all three choices. Changing Columns or Display
restarts the machine and restores the card's default drives and startup. Missing, invalid or
unavailable saved preferences use 40 columns.

The firmware pin is Tecos `2d1e705`, with every program on the card saying Tecos, whose banner says "Tecos 0.1 for TEC-1G", with TBUG from tbug `1215559` (`tbug NAME`, F1 for help, the Labels view, no key repeats, the first stop in Code), a bare service name read from A: as a COM is, BOUNCE titled BAZ BASIC, BAZC, the BASIC compiler under its new name, `TAS.COM` on every A: volume, the CCP's own pager, 96-byte line history, `CLS` and the prompt `A:SYSTEM>` naming the drive's volume, with or without the shell (ABI 5.6, `TNPAGE` and `TNPRMPT`), Shift-Tab as back-tab, with the packed ROM font (glyphs through service 17), services claiming RST 7 alone,
the COM launch vector `COMVEC`, the ROM's name parser exported as `TNPARSE` (ABI 5.4) and F1-F10 on Fn with a digit key, Page Up, Page Down, Home and End on Fn with an arrow and Shift with an arrow sent as xterm sends it, with the five-volume starter card (SYSTEM, ASM,
BASIC, MON3 and GAMES on A:, WORK on B:, a spare C:) and TBUG from tbug `1215559`, with its symbols built in, which builds with
TAS alone, on the release 1 candidate with BASIC: the Compact font, a cold
40-column console, the squeezed ROM with a small CCP and three drives,
`SHELL.SVC`, the resident shell, in 9 pages, `MON3.SVC` for MON-3's programs,
in 19 pages, TED from TED `b2f98bc`, with F9 to build and F5 to run, which keeps its session in `TED.SES`, `TED.ERR` and `TED.PRJ` and its document on the card for files up to 65,535 bytes, TAS from TAS `f1e4dbc`,
which takes several statements on a line and writes Intel HEX, and BAZC, the compiler, from Baza `3f31488` with its runtime from the same commit
and `BOUNCE.BAS` from Baza `7beac04`, BAZ, the BASIC interpreter, from Baza `3f31488`, with the card's `BOUNCE.BAS` and
`TIMES.BAS` in the BASIC style, and the Compact font's notices shipped beside
and inside the page. Tecos builds one card, and the page runs it: the starter
card, 14 MiB, of six volumes on three drives: SYSTEM on A:, WORK (8 MiB,
empty, the work disk) on B:, and the themed volumes ASM, BASIC, MON3 and
GAMES, which `CD A:NAME` puts on A:; C: is a spare drive. Every A: volume
carries the core set, `STARTUP.CMD`, `SHELL.SVC`, `GLCD.SVC`, `TED.COM`,
`TBUG.SVC`, `TBUG.HLP` and `TAS.COM`, plus its theme's files. SYSTEM adds
`BAZC.COM`, `BAZC.RTL`, `BAZ.COM`, `MON3.SVC`, `SAMPLE.ASM` and `TIMES.BAS`;
ASM adds `SAMPLE.ASM`, `DEMO.ASM` and `HELLO3.ASM`; BASIC adds BAZC
and its runtime and BAZ with `TIMES.BAS`, `BOUNCE.BAS`, `CAVERNS.BAS` and
`CAVERNS.TXT`; MON3 adds `MON3.SVC` with `SNAKE9.ASM`, `SNAKE9.BIN`
and `HELLO3.ASM`; and GAMES holds the finished programs, `CAVERNS.COM`,
`BOUNCE.COM`, and `SNAKE9.BIN` with `MON3.SVC`. The card's `STARTUP.CMD` loads
`SHELL.SVC` first, so the shell holds the prompt when SYSTEM is selected on A:, and the
prompt names the drive and its volume, `A:SYSTEM>`. The shell has `CD`, which
changes the directory presented by a drive (`CD A:GAMES`, `CD ?` to list them), `COPY`, `DEL`,
`SERVICES`, `CLS`, `ECHO` and `PAUSE`, `DIR` with a row for each file, its
whole name and its size, as `SHELL.SVC       4224`, then the count, the bytes
and the drive's free space (`DIR /W` is the ROM's wide listing), the
`[more]` pager in `TYPE` and `DIR`, history on Up/Down and ^W/^N, and lines of
several commands, joined by `!` (always go on) or ` &` (go on if the last one
succeeded). The ROM's own prompt provides `CD`, `DIR`, `ERA`, `REN`,
`TYPE`, `CON` and `UNLOAD`; Tecos's
[docs/shell.md](https://github.com/jhlagado/tec-os/blob/0ceac781c1fc/docs/shell.md)
has the rest. The shell's eleven pages leave 43,776 bytes of TPA
with three drives (the word at `0006h` is `AC00h`), seven pages more than the
eighteen-page shell left. `DIR`, `COPY` and `SERVICES` live in an overlay the
shell reads from its own file, on the drive it was loaded from, when one of them runs.
Qualification remains in progress.
The hosted build details identify the version currently available online.
After `CD A:ASM`, `TAS DEMO` then `DEMO` build and run the
hardware demo, and `TED DEMO.ASM` reads it; `TAS SAMPLE` and `SAMPLE` build
and run a first program. After `CD A:BASIC`, `BAZC TIMES` and `TIMES` build one in BASIC, and `BAZC
BOUNCE` and `BOUNCE` a sprite game on the PICO9918: tap W, A, S and D or the
arrow keys to steer, Q to quit. BAZC shows a spinner while it compiles. In
`TED TIMES.BAS`, F5 runs it under BAZ and comes back to TED; F9 builds it.
GAMES has `CAVERNS` and `BOUNCE` ready to run. Build the source-only example with `TAS HELLO3 HELLO3.BIN` first.
`MON3.SVC` gives `MON3>`, where `LOAD HELLO3.BIN` and `GO` run `HELLO3`, a
MON-3 program that writes four lines on the LCD and counts on the digits; on
the page, Esc on the matrix keyboard returns to `MON3>` (on the board, AD on
its keypad does too), and `EXIT` to `A:SYSTEM>`. `TAS HELLO3 HELLO3.HEX`
writes the program as Intel HEX instead, which `LOAD HELLO3.HEX` takes. `MON3.SVC`'s
loader passes over a HEX file's start-address record (type 05h), which TAS
doesn't write, and a bare `GO` starts at the lowest address loaded; while a
write is still pending `GO` prints `?` and starts nothing.

## BASIC Caverns

Select PICO9918 at **80 columns**, type `BAZC CAVERNS` to compile the supplied
source, then `CAVERNS` to play. The 35,968-byte executable is created on your
card; it is not preinstalled. `TYPE CAVERNS.TXT` gives instructions and
`TED CAVERNS.BAS` opens the author-refined BASIC source. The matching BAZC
compiler/runtime pair is on the card; compilation works with the shell resident.
The game includes its selected runtime rather than loading BAZC.RTL separately.
QUIT followed by N returns to the shell. Returning home banks treasures and
shows the score while permitting more exploration. Developer checkpoints are
separate from this public source-only disk; there is no in-game SAVE command.
The listing uses ten-step line numbers, uppercase keywords and lowercase
variables, leaving room for reader experiments. The assembly Caverns80
comparison remains development-only.

If this browser already holds a card, download it before selecting **New
starter card** to receive the refreshed files. Reloading alone preserves your
existing card. The firmware tests include a complete quest, a 54-room tour and
the exact TED copy/edit/save/build/run/reopen exercise; these are emulator
results. Physical-board and author gameplay review remain separate.

Saved cards with `SHELL.SVC` retain that copy. The eleven-page shell needs a
ROM at ABI 5.4 or later and refuses to install on an older one.

The card line under SD card and the Drive list show each volume on the drive
the running machine has it on, so after `CD D:GAMES` they show `D: GAMES`. A
reset keeps the drives as `CD` left them. After `CD A:GAMES`, a reset can
give the bare `A>` on GAMES. The ROM's `CD ?`, `CD A:SYSTEM` and `SHELL.SVC`
restore the shell. The prompt always returns to user area 0. Power cycle restores the card's default drives and startup.

A browser that already holds a card keeps it; press New starter card for
this one. A card with no `SHELL.SVC` on A: and no `MON3.SVC` that is entered
as it installs, as a card saved before the shell is, is brought up to date as
the page powers it on: it gets the starter card's `SHELL.SVC`, and the
starter's `MON3.SVC` in place of its own if it has one, and `SHELL.SVC` goes
first in `STARTUP.CMD`. The serial pane says what was written, and the card's
other files and its volumes are as they were. So taking off both `SHELL.SVC`
and `MON3.SVC` brings the shell back at the next power-on, while a card whose
`SHELL.SVC` alone was taken off keeps today's `MON3.SVC` and is left at the
ROM's bare prompt. If the files can't be written, a full A: for one, or the
starter card can't be fetched, the card boots without the shell and the serial
pane says why; the next power-on tries again.

The saving panel under SD card reports three separate stages:

- **Guest cache** reports a pending-block count at validated firmware boundaries.
  “Last check” describes an earlier observation; “unavailable” means the page
  cannot validate this firmware or memory state. A zero count does not prove
  that an application closed its file.
- **Card image** is the current emulated SD contents. File browsing and
  **Download image** read these bytes, excluding pending guest RAM and an
  application's unclosed buffers or directory information.
- **Browser storage** shows pending, saving, saved, failed or protected state.
  “Saved card image in this browser” follows a completed IndexedDB transaction
  for the current card bytes. It can appear alongside pending guest data.

The page attempts autosaves at two-second intervals; this is a retry opportunity,
not a completion deadline. A failed save leaves the card in memory and keeps its
failure visible while retrying. If a stored record cannot be read or parsed,
saving stays disabled to protect it, including after Open image, New starter
card or imports. Download image keeps the session's card bytes; reload retries
the protected read. Browser storage can fail or be cleared.

Tecos separately holds pending writes in the machine's memory. OS calls
prioritise that work, combining changes to the same block while queued.
Required input tries to drain pending writes before waiting. Failed acknowledged
data writes stay pending and are reported for retry. A rejected directory update
is not published; a prompt alone cannot certify a failed flush. Housekeeping is
cooperative: it cannot run while a program keeps the CPU without calling the OS.
It does not complete an application's unclosed file or promise crash-proof storage.
The page never advances a paused guest to inspect or flush it.

If disk state cannot be rebuilt, `Disk reset failed` / `Enter retries` waits
for Enter before normal commands resume. Reset, Power cycle, New starter card,
Open image, Copy file to drive and a change of Columns or Display restart the
machine and discard writes still in its RAM cache and unclosed application work.
Check and resolve disk errors before restarting. Copy file stages and saves the
changed card when browser saving is available, then resets the guest. New starter
card and Open image also replace the card. The saving panel reports stages rather
than an overall guarantee that every application change has been saved.

Copy is disabled while a card operation is running or the current drive selection
cannot be read safely. Its availability line is separate from save and error
status. If the guest leaves input wait while a file picker is open, Copy can
still refuse without reading the files or changing the card; return to console
input and select the files again. Availability does not certify a flushed cache.

[Qualification](docs/qualification.md) records the pin, its ROM and the tests
that pass on it.

Tecos is a submodule at `tec-os/`, and its commit there is the pin. The page imports Tecos's machine, card and recipe libraries
from it and holds no copy of them. The viewer installs nothing of its own: the runtime, esbuild and Playwright resolve from
`tec-os/node_modules`, which `npm run tecos` installs. `pins.json` holds the SHA-256 of the ROM, of each file on the card and of the starter recipe's canonical form,
as Tecos's build at the pin gives them.

`npm run tecos` needs read access to six repositories: jhlagado/tec-os, the `tec-os` submodule, at the pin, and the five its
inputs come from, at the commits Tecos's `test/inputs.json` pins: jhlagado/tas (`f1e4dbc` for `TAS.COM` and the runner),
jhlagado/ted (`b2f98bc` for `TED.COM`), jhlagado/baza (`3f31488` for the compiler, the runtime and `BAZ.COM`, `7beac04` for
BOUNCE), jhlagado/tbug (`1215559` for `TBUG.SVC` and `TBUG.HLP`) and jhlagado/debug80-tec1g-mon3
(`000c052`, MON-3's ROM and sources). Without that access, supply the inputs in `tec-os/.inputs/`, or use the [live demo](https://jhlagado.github.io/tec-os-viewer/).

```
git clone --recurse-submodules https://github.com/jhlagado/tec-os-viewer.git
npm run page
npm start
```

Open `http://localhost:8765`. For an existing build, just run `npm start`.
The local server uses esbuild from the submodule; Python is not needed.

Tecos builds its ROM, card files and services with TAS, run on the host from TAS's runner. `npm run tecos` takes the
runner from `TECOS_TAS_HOST` when set, else `tec-os/.inputs/tas-host`; when neither is there it clones TAS at the runner commit Tecos pins into `tec-os/.inputs/tas-host` and installs its dependencies, as
Tecos's README describes, and Tecos checks the runner against its pins.

- `npm run tecos` builds Tecos's ROM and media in the submodule and stops, naming the cause, if the submodule has changes or what
  it made differs from `pins.json`. That includes the ROM, the card's files and the starter recipe, which is pinned in full by its
  canonical digest. It runs Tecos's `npm run inputs` first, which takes the inputs Tecos's `test/inputs.json` pins, among them
  `TAS.COM` from TAS, `TED.COM` from TED, `BAZC.COM`, `BAZC.RTL`, `BAZ.COM` and `BOUNCE.BAS` from Baza and MON-3's ROM and sources,
  each from its variable there (`TAS_COM`, `BAZC_COM` and the rest) when set, else `tec-os/.inputs/`, else a pinned sibling checkout
  beside `tec-os/`, as Tecos's README says, else fetches it, and refuses any that differs from its pin. To supply the files
  without fetching them, put them in `tec-os/.inputs/` or name them in those variables.
- `npm run web` bundles the page into `dist/`, with the ROM, the card's files and `FONT-NOTICES.txt`; the font notices also appear in the
  page. It writes `dist/build.json` last, naming both commits, whether each tree was clean and every file's hash.
- `npm run page` runs both, then writes `dist/tec-os-viewer.html`, one page with everything embedded, labelled with this
  repository's commit and Tecos's. It refuses, naming the cause, unless `dist/build.json` records a clean build of the current
  commits and every file in `dist/` still matches it.
- `npm test` runs every test; `npm run quick` runs the bundle and the serial board's boot, in seconds. Both need `npm run tecos` first.

Browser tests normally use Playwright's installed Chromium. Where browser
downloads are unavailable, `TEST_CHROMIUM=/usr/bin/chromium npm test` selects
an installed real Chromium explicitly. Record its version with the test result;
this is not qualification of Playwright's separately distributed browser build.


For a complete strict run under Origo's shared memory guard, use
`TEST_CHROMIUM=/path/to/chromium npm run test:strict`. Each test entry file
runs once in a fresh Node process with the existing assertions and strict
input requirements. The enclosing guard covers the entire suite. Set
`TEST_REPORT_DIR` to a fresh empty directory to retain every per-file TAP
and the verified `full-suite.json` aggregate; otherwise a temporary directory
is created. Missing, changed, incomplete, failed or skipped evidence refuses
qualification. Normal `npm test` is unchanged.

Browser save and stored-card scenarios have individual entry files so each
scenario has its own process lifetime. Shared helpers register no tests.
Stored-card setup reuses its seed tab for a fresh application document after
the native storage transaction completes.

## TBUG, the LCD debugger

The page's card carries TBUG.SVC and TBUG.HLP on every A: volume. At the
prompt, type `unload`, then `tbug name` for a COM on the card, such as
`tbug step`; from B:, `tbug step` still finds A:TBUG.SVC. TBUG's first
stop opens in Code. Keys typed anywhere on the page but the serial pane, the
phone keyboard and the page's controls go to the matrix with their Shift or
Ctrl, whichever display was clicked, and F1 to F10 go as Fn with a digit (F10
as Fn+0), as on the TEC-1G. On a Mac, press fn with the F-key unless the
keyboard sends standard function keys. The matrix doesn't repeat: a key held
is one press, and it lifts at its keyup. TBUG's keys:

- C, R, L, S and M open Code, Registers, Labels, Stack and Memory; Tab and
  Shift+Tab cycle them.
- F1 opens help. F5 runs, or runs to the selected line; F6, F7 and F8 step
  out, over and in (F8 also into RST 08h to 28h).
- Space sets or clears a breakpoint in Code and Labels.
- Enter follows a jump or call in Code, opens a label in Code from Labels,
  edits in Registers and Memory (as E does), and opens a Stack slot in Memory.
- A opens Memory at the selection's address. In Memory, B, D, H, X and Y jump
  to the byte at BC, DE, HL, IX and IY.
- P goes to PC: Code's top row, Registers' PC field, or PC's byte in Memory.
- Left and Right pan Code's selected line, and move Memory's cursor.
- G goes to an address; F in Labels finds a label by the start of its name.
- Esc goes back through up to four places. Q quits, after "Quit TBUG? Y/N".
- Ctrl+Esc held breaks in at the next BDOS call, during F7 and F6 too. The [TBUG book](https://tec-os.org/tbug/) walks through a first
session.

The TBUG browser tests are outside `npm test`. Run them with
`TEST_CHROMIUM=/usr/bin/chromium node --test test/tbg/*.test.mjs`. The first
assembles the book's STEP.ASM with TAS on the card, starts it with `tbug step`, steps,
sets a breakpoint and checks the labels from STEP.TBG. The second drives Code,
G, Esc, F5 to a line, step out and the help pages.

## Component preview

The [component preview](https://jhlagado.github.io/tec-os-viewer/preview/)
runs candidate TBUG and TAS files on the standard Viewer and its pinned
Tecos ROM. It has its own saved card and display preferences. A new pair
of component commits starts with a fresh card.

To generate and check a preview, pass the full commits for the Viewer Pages
base, TBUG and TAS, and a new output directory. The generator needs Git read
access to all three repositories. The browser check uses Playwright from the
Tecos submodule, with an explicit Chromium path when required.

```sh
node tools/component-preview.mjs <pages-sha> <tbug-sha> <tas-sha> <new-output-dir>
TEST_CHROMIUM=/path/to/chromium node tools/smoke-component-preview.mjs <output-dir>
```

Add `--ted <ted-sha>` after the output directory to include TED. The browser
check then also opens `sample.asm` in TED and exits to the Tecos prompt.

The generator writes the page and `build-info.json` under `preview/` in the
output directory. It also writes the `tbg-preview/` redirect and a copy of the
metadata for older links. It checks the base page's published digest and
records the component files' commits, sizes and SHA-256 hashes. After the
browser check, publish both directories on `gh-pages`. Refresh the standard
Viewer base to preview against a different Tecos ROM.
