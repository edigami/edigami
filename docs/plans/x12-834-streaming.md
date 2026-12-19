# Plan: the streaming API of `@edigami/x12-834`

Written 2026-12-19. Turns [RFC 00004](../rfc/00004-x12-834-streaming-parser.md), decisions 1–7, into small steps. The RFC says what `tryParseStream` does and which shared pieces it is built from. This plan adds the order those pieces are built in, and the details the RFC leaves open. It is the first row of the RFC's Follow-ups, and step 29 of the [gaps roadmap](x12-834-gaps-roadmap.md) wrote it.

## How to use this plan

- Each step is one small commit or pull request that leaves `main` green, written test-first.
- Once a step is merged, tick its box and add the date, as in `Done 2026-12-20: …`.
- Phase A changes only `x12-core`, and `tryParse` gives the same result after every step. Phase B adds the stream; phase C, the faker's chunks and the large file; phase D, the docs.
- A step that changes a published package (`x12-core`, `x12-834`) adds its changeset in the same commit: a minor for a new export, none for a change no caller can see. The private faker gets none.
- Done means every decision of RFC 00004 maps to at least one step here, every step is ticked, and the RFC can move to DONE.

## Decisions and gaps

| #   | Gap                                                                     | Needed by | Status                                                                                                                                                                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | The shape of `SegmentReader` (decision 5)                               | Step 1    | **Decided:** `new SegmentReader()`, then `push(chunk: string): ReaderItem[]` and `end(): ReaderItem[]`, each returning the items the text so far completes, the same `ReaderItem`s `readSegments` yields. A `push` after `end` throws, as a programmer error                                                            |
| S2  | The shape of `EnvelopeMatcher` (decision 5)                             | Step 2    | **Decided:** built like `LoopMatcher`. `push(segment): readonly X12Issue[]`; an `open` getter, the open envelopes, outermost first, each its spec and opener; and `end(textLength?)`, which returns the `truncated` issue if any. A caller tells a transaction set's body segment by `open`, so no event type is needed |
| S3  | The `LoopMatcher` method that hands over closed loops (decision 5)      | Step 3    | **Decided:** `takeClosed(loop: string): Loop[]`: the loops with that ID directly in `content` that have closed, in file order, removed from `content`. A loop is closed once a segment outside it has been pushed. `end()` closes the rest, so a final `takeClosed` returns the last member                             |
| S4  | When the stream's changeset ships, before its README section is written | Step 5    | **Decided:** step 5 adds the changeset and a short README entry, and step 11 completes the README. The "Version Packages" pull request isn't merged between them, so no release has the function without its docs                                                                                                       |
| S5  | The large file's time budget for the stream (decision 7)                | Step 10   | **Open, decided in step 10** by measurement, as the thin-slice plan's G2 was: about three times the local median, for the fastest of three runs                                                                                                                                                                         |

S1–S4 were decided with this plan on 2026-12-19.

## Steps

### A. One core, in `x12-core`

- [ ] **1. `SegmentReader` (S1).** The reader's state moves into a push-based class, and `readSegments` becomes a loop over it with the same signature and output. The chunk-boundary guard runs on both: every split of every fixture gives the same items through `readSegments` and through `push` and `end`. A minor changeset: the new export.
- [ ] **2. `EnvelopeMatcher` (S2).** It checks nesting, counts and control numbers one segment at a time, and keeps only each open envelope's counts and opener, never its segments. `parseEnvelopes` keeps its signature and result, rebuilt on the matcher. Every envelope fixture gives the same result as before, and a test shows the matcher holds no segment of a closed envelope. A minor changeset.
- [ ] **3. `LoopMatcher.takeClosed` (S3).** Tested with the small made-up spec `loops.test.ts` uses: closed loops come out in file order, an open loop stays until a segment outside it or `end()`, and `content` no longer holds what was taken. A minor changeset.
- [ ] **4. `tryParse` on the core.** `x12-834`'s mapping splits into a head (BGN to 1000C) and one member at a time. `tryParse` drives `SegmentReader`, `EnvelopeMatcher` and `LoopMatcher` as the stream will, and collects the result. Every snapshot, truth check and invalid fixture gives the same result unchanged, and the large file stays in its budget. No changeset: no caller can see the change.

### B. The stream, in `x12-834`

- [ ] **5. Tracer: `tryParseStream` on one fixture (decisions 1, 2 and 4).** `tryParseStream(source: AsyncIterable<string> | Iterable<string>)`, yielding `transaction-set`, `member` and `issue` items, and the exported types `Enrollment834Item` and `BenefitEnrollmentHead`. Tested on `add-subscriber-with-dependents`, read whole and one character at a time: the collected items equal `tryParse`. A minor changeset and a short README entry (S4).
- [ ] **6. Same as `tryParse`, everywhere (decision 3).** For every valid and invalid fixture, the collected stream equals `tryParse`, read whole, one character at a time, and at the chunk-boundary guard's splits. A skipped transaction set or group (`unsupported-version`) gives its issue and no `transaction-set` item.
- [ ] **7. Order (decisions 2 and 3).** One test for each rule: each member comes after its `transaction-set` item, and a segment's issues come before its member. The SE count issue comes after the set's last member, the GE and IEA issues after that, and `truncated` last of all. A set with no member gives its `transaction-set` item at its SE.
- [ ] **8. It streams (decisions 1 and 2).** A source that throws if read past a given chunk shows that the first member is yielded before the source ends. A `break` after the first member calls the source's `return()`. An error the source throws reaches the caller as thrown. The test inputs: an async generator, a `ReadableStream` of strings, and a `ReadableStream` of bytes piped through `TextDecoderStream` with `ignoreBOM: true`, which gives the BOM fixture its `bom` issue. These run on the Node.js test runner, and the package's own types never name `ReadableStream`.

### C. Faker chunks and the large file

- [ ] **9. `serializeChunks` (decision 6).** In the faker: a generator yielding one string per segment, its terminator and line break included, with the BOM before the first when the layout asks for it. `serialize` becomes its join. `pnpm fixtures` leaves every fixture unchanged, and a test checks that the chunks join to `serialize`'s output for every layout.
- [ ] **10. The large file, streamed (decision 7, S5).** `large-file.test.ts` also feeds the 10,000-member file to `tryParseStream` as `serializeChunks`, never as one string. It checks for 10,000 members and no issue, within a budget set from measurements (S5) and recorded in the test. RFC 00001's "Streamed large files" row and RFC 00002's decision 11 row are delivered.

### D. Docs and close

- [ ] **11. Docs (decisions 1, 3 and 4).** `x12-834`'s README gets a streaming section with four parts:
  - `tryParseStream` with a `ReadableStream` from `fetch`;
  - the BOM warning;
  - the five-line adapter over `getReader()`;
  - what a caller does with members before the stream's end: stage them, or apply and reconcile. It ends with a break-on-first-error example.

  Each example runs as a test, as the README's existing example does. `x12-core`'s README names `SegmentReader`, `EnvelopeMatcher` and `takeClosed`.
- [ ] **12. Close.** RFC 00004's first Follow-ups row is delivered, so the RFC moves to DONE. RFC 00003's streaming rows, RFC 00002's decision 11 row and RFC 00001's large-file row are marked done, pointing here. The gaps roadmap's phase F is ticked.

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- `pnpm fixtures` leaves `fixtures/` and the generated docs unchanged.
- `tryParse`'s snapshots don't change: a step that changes one is a bug, not an update.
