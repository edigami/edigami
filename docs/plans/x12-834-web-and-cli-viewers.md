# Plan: the X12 viewer, `@edigami/x12-view-model` and `@edigami/x12-viewer`

Written 2026-12-19. Turns [RFC 00005](../rfc/00005-x12-viewer.md), decisions 1–18, into small steps. The RFC says what the viewer shows and how it is built. This plan adds the order the pieces are built in, and the details the RFC leaves open. It is the first row of the RFC's Follow-ups.

## How to use this plan

- Each step is one small commit or pull request that leaves `main` green, written test-first.
- Once a step is merged, tick its box and add the date, as in `Done 2026-12-20: …`.
- Phase A changes `x12-core` and `x12-834`, and each of its steps adds a changeset in the same commit: a minor for a new optional field or export.
- Phases B–E build the two new packages. They stay `"private": true`, with no changeset and no place in the `fixed` group, until step 24 releases them (V3). `release.test.ts` already skips private packages, so `main` stays releasable, and no release has half a viewer.
- Done means every decision of RFC 00005 maps to at least one step here, every step is ticked, and the RFC can move to DONE.

## Decisions and gaps

| #   | Gap                                                                                                              | Needed by | Status                                                                                                                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | The shape of a row (decision 8)                                                                                  | Step 4    | **Decided:** plain data (decision 10): its `kind` (`header`, `segment`, `issue`, `close` or `notice`), its address, its depth (the rails), its text as `[start, end)` offsets into the file's text rather than a copy, its element spans, its name, and its parent as a row index. The core yields rows from a generator (decision 15) |
| V2  | How the core finds envelopes and loops (decision 14)                                                             | Step 4    | **Decided:** with `x12-core`'s `readSegments`, `parseEnvelopes` and `matchLoops`, as they are today. Specs come as a list, picked by ST01 and the version in GS08 or ST03. Once the [streaming plan](x12-834-streaming.md)'s `SegmentReader` and `EnvelopeMatcher` land, a later step can move onto them; nothing here waits for them  |
| V3  | The new packages' versions and release                                                                           | Step 3    | **Decided:** each starts at the group's current version, private. Step 24 removes `private`, adds both to `fixed`, and adds one minor changeset                                                                                                                                                                                        |
| V4  | `release.test.ts` reads `publishConfig.exports['.']` of every published package, and an app is run, not imported | Step 12   | **Decided:** the app also exports its entry point, `run(argv, io)`, which the `bin` calls and the command's tests drive. The test holds as it is                                                                                                                                                                                       |
| V5  | A new package's first publish: npm's trusted publishing and JSR's link are set on a package that exists          | Step 24   | **Decided:** publish both by hand once, as the tech stack's [Publishing by hand](../architecture/tech-stack.md#publishing-by-hand) describes, then add the trusted publisher on npmjs.com for each, and link `x12-view-model` to the repo on jsr.io                                                                                    |
| V6  | The time budget for the 50,000-member view (decision 18)                                                         | Step 11   | **Open, decided in step 11** by measurement, as `large-file.test.ts` did: about three times the local median, for the fastest of three runs                                                                                                                                                                                            |
| V7  | The pager where there's no `less`, as on many Windows machines (decision 13)                                     | Step 14   | **Decided:** `$PAGER` when set, else `less -R` when found, else straight to standard output                                                                                                                                                                                                                                            |
| V8  | The terminal UI's library (decision 4)                                                                           | —         | **Out of this plan:** chosen with the terminal UI, a follow-up of the RFC, under the Apps rules: pure JS, no native addon, no install script                                                                                                                                                                                           |

V1–V5 and V7–V8 were decided with this plan on 2026-12-19.

## Steps

### A. Names, in `x12-core` and `x12-834`

- [ ] **1. Contextual names (decision 6).** An optional `name` on `LoopSpec` and `SegmentUse` in `packages/x12-core/src/spec.ts`, filled in for every loop and segment use in `packages/x12-834/src/spec.ts`: `2300` "Health Coverage", `NM1*IL` in 2100A "Member Name". `spec.test.ts` checks every entry has one. Names are written for this project, with pyx12 and the companion guides read for reference only. A minor changeset for both packages.
- [ ] **2. The generic segment dictionary (decision 6).** `x12-core` exports the names of the segments any X12 file has (ISA, GS, ST, SE, GE, IEA, TA1, NM1, N3, N4, DTP, REF, PER, DMG, and the rest the 834 uses), for segments no spec names. A test checks every segment of every fixture has a name, from a spec or from the dictionary. A minor changeset.

### B. `@edigami/x12-view-model`

- [ ] **3. The package (decisions 2 and 16, V3).** `packages/x12-view-model`, wired as `x12-core` is: `package.json` (private), `jsr.json`, `tsdown.config.ts` with `platform: 'neutral'`, `tsconfig.json` and `tsconfig.test.json`, a README stub, and the docs and doc-comment tests the other packages have. It depends on `@edigami/x12-core` only, and uses the ES2022 library only.
- [ ] **4. Tracer: the generic view (decisions 1, 5 and 14, V1, V2).** A generator, `rows(text, { specs })`, yields envelope headers, the segments of each transaction set flat inside it, closers and closing rails, with addresses padded to the file's width (at least 4) and names from the dictionary. Names come as an optional layer over the raw rows, so the analyst view can add its own layers later. Snapshots for every `fixtures/x12/envelope` file.
- [ ] **5. Loops through specs (decisions 5, 6 and 14).** With `benefitEnrollmentSpec` in the list: loop headers with ID, name and repeat (`#2`), contextual names, and the address's second part counted inside the innermost container (an opener is 1; a closer counts after its envelope's content). A transaction set no spec matches keeps the generic view. Snapshots for every valid 834 fixture.
- [ ] **6. Element spans and addresses (decisions 5 and 8).** Each segment row's element spans, components and repeats included, and a lookup from an offset in a row to its address: `0015:0001:INS08`, `0015:0001:DMG05-2`, or `0015:0001:INS` between elements. Table tests, and the status line's text: the address, the element's name and value when the spec has them, the container path, the SE01-style number.
- [ ] **7. Issues (decision 9).** Marks on segments and elements, message rows under their segments, header rows for `bom` and `invalid-isa-length`, the closing row for `truncated` that closes every open block, the count, and the lookup from severity to marker and colour. Snapshots for every invalid fixture, and a test that every kind in `issueKinds` has a place.
- [ ] **8. Folding (decision 8).** The list of visible row indexes, folding and unfolding a block, and each folded block's summary: its segments, its issues, its matches.
- [ ] **9. Full-text search (decision 10).** Matches as ranges in rows, ignoring case, the next and the previous match, unfolding on the way, and the filter and dim modes, with the context of a segment or of its loop repeat.
- [ ] **10. Search by structure (decision 10).** The query parser, with the position of each error: table tests for every example in the RFC and for each kind of error. The evaluator runs on the rows: `/` means anywhere inside, `GS` is the envelope before a `/` and the segment at the end, and a match highlights its element.
- [ ] **11. Guards (decisions 10, 15 and 18, V6).** The view's data survives `JSON.parse(JSON.stringify(…))` unchanged, for every fixture. A 50,000-member file built by the faker at test time gives its rows within the budget V6 sets; the measurement and the budget are recorded in the test, as in `large-file.test.ts`.

### C. `@edigami/x12-viewer`: print mode

- [ ] **12. The package (decisions 2, 3 and 16, V4).** `packages/x12-viewer`: private, no `jsr.json`, the root's `engines`, `bin` entries `x12-viewer` and `x12v`, and the export `run(argv, io)`. Every input and output goes through one adapter module, `src/io/node.ts`: files, standard input, the terminal, the server, opening the browser. Convention tests: only `node:` built-ins, a `bin`, no `jsr.json`, no install script, and no dependency with a native addon or an install script.
- [ ] **13. The print renderer (decisions 7, 9 and 17).** The layout: address, gutter, rails, segment text and the name column. The 16 ANSI colours, `NO_COLOR`, `--ascii`, and `--width` (the terminal's, or 120 when piped), with long segments wrapped under continued rails. Golden files for every fixture at width 120, with and without colour.
- [ ] **14. The command (decisions 9, 10 and 13, V7).** `--print` and the default when the output isn't a terminal, standard input, `--color`, `--no-issues`, `--fail-on-issues`, `--grep`, `--query`, `--context segment|loop`, and the pager (V7). The help text says a later version opens an interactive view in a terminal. Tests for each mode and each exit code.

### D. The browser view

- [ ] **15. Tracer: rows in a page (decisions 11 and 15).** A Preact page in `packages/x12-viewer/src/web/`, written in React's style, built by tsdown for the browser into `dist/web/`. It draws rows through `@tanstack/virtual-core`, wrapped rows included. `--web file.834` serves it on `127.0.0.1`, port 8834 or `--port`, with a random token in the URL and the file from memory. A taken port stops the command with a message that suggests `--port`. The server stops on Ctrl+C or when the page closes. No request goes anywhere but the server.
- [ ] **16. Moving around (decisions 8 and 17).** The mouse and the keyboard: arrows by segment and element, `n`/`N`, `/`, Enter to fold, `e` for issues. The status bar shows what step 6's lookup gives. A test shows that the DOM holds the same number of rows for a small file and a large one.
- [ ] **17. Search and issues in the page (decisions 9 and 10).** One search box with the Text/X12 switch and a query's error under it, the filter and dim modes, the Issues panel with a link to each issue's segment, and the issue toggle, on by default.
- [ ] **18. Stored files (decision 12).** The IndexedDB store: each file's text, name, size, SHA-256 hash, added and last opened. The same file opened again keeps one entry. The 7 days are counted from the last opening, as plain functions given a clock. Pins, the sweep when the page opens, `--no-store` and the page's setting, and the notice on first use. Tested on `fake-indexeddb`.
- [ ] **19. The rest of the page (decisions 11, 12, 15 and 17).** The Stored files panel (checkboxes, Remove selected, Remove all after a confirmation, the total size), dropping a file on the page, and `--web` with no file. Settings in `localStorage`, light and dark themes following the system, colours with WCAG AA contrast, and the warning above 25 MB. Components tested on `happy-dom`.
- [ ] **20. A real browser (decision 18).** Vitest's browser mode with Playwright, Chromium only, a few tests: the virtual list with wrapped rows, scrolling to a match, the status bar on hover, dropping a file, and the server refusing a request without its token. CI installs Chromium for it.

### E. CI, docs and release

- [ ] **21. Bun and Deno, for information (decision 3).** A CI job runs `x12-viewer --print` on a fixture under Bun and under Deno, with `continue-on-error`, so it reports and never fails the build.
- [ ] **22. READMEs (decisions 3, 11–13 and 15).** `x12-view-model`: what it gives and an example that runs as a test. `x12-viewer`: installing, the modes and flags, the note on health information, the 7 days and why a file can outlive them while the viewer stays closed, the sizes tested, and the coming change of the default in a terminal.
- [ ] **23. Check against the RFC.** Every decision of RFC 00005 maps to a step here, and each of its query examples runs as a test.
- [ ] **24. Release (V3, V5).** Remove `private` from both packages, add them to `fixed`, add a minor changeset, and add a step publishing `x12-view-model` to JSR in `release.yml`, after `x12-core`. Publish both by hand once, then set up their trusted publishers on npm and link `x12-view-model` on jsr.io.
- [ ] **25. Close.** RFC 00005's first Follow-ups row is delivered, so the RFC moves to DONE, with its other follow-ups moved to plans or issues that own them.

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- `pnpm fixtures` leaves `fixtures/` and the generated docs unchanged.
- Snapshots and golden files change only on purpose: a step that changes one without meaning to has a bug.
- Every file in a test is one of this project's synthetic fixtures, or is built by the faker at test time (CLAUDE.md).
