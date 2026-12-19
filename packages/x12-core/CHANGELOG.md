# @edigami/x12-core

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.3

No changes in this release.

## 0.3.2

No changes in this release.

## 0.3.1

### Patch Changes

- 67f2020: Find the types under TypeScript's older `moduleResolution: "node"`. That setting ignores `exports`, so it found no types and reported "Cannot find module". The package.json now also names `types` and `main` at its top level.

## 0.3.0

### Minor Changes

- 17e0b84: Every `@edigami` package now shares one version, and each release publishes all of them, even one with no change. Install the same version of each and they work together. To join `@edigami/x12-core` at 0.3.0, `@edigami/x12-834` goes from 0.1.1 to 0.3.0, so it has no 0.2.0.
- 4cba2b3: Check envelope counts and control numbers in `parseEnvelopes` (RFC 00003, decision 5):
  - `EnvelopeSpec` has two new optional fields. `count` names the closer's element that counts what the envelope holds: its segments, or the envelopes of one name directly inside it. `controlNumber` names the opener's element that the closer repeats. The standard specs set both: SE01, GE01 and IEA01, and ST02/SE02, GS06/GE02 and ISA13/IEA02.
  - A wrong count gives `se-count-mismatch`, `ge-count-mismatch` or `iea-count-mismatch`. `expected` is the real count, and `actual` is what the closer has, as a number when it is one. A control number the closer doesn't repeat gives one of the 3 `…-control-number-mismatch` kinds, with both values as strings. Envelopes closed by a closer out of order aren't checked, because that closer has already been reported.
  - The new third parameter, `textLength`, is the text's length. A `truncated` issue reports it as `actual` and `offset`. Without it, both default to where the last segment ends, which doesn't count a line break after it.
- 24b66b5: Check elements against the spec (RFC 00003, decisions 4 and 5):
  - `checkElements` checks a segment's elements against those its `SegmentUse` lists. An `ID` element with a code list must hold one of its codes, or it is an `invalid-code` issue listing the codes `allowed`. A date must be a real calendar date, or it is an `invalid-date` issue. A date is a `DT` element, or one whose new `ElementSpec.formatQualifier` element says `D8` or `RD8`. The issue's `offset` is where the element starts. An empty element isn't checked.
  - `LoopMatcher` and `matchLoops` run these checks on every segment they place, its loop's opener included, and keep a bad value as sent. `LoopMatcher.push` returns the issues it finds.
  - `toIsoDate` turns a `CCYYMMDD` date into an ISO string, or gives `undefined` when it isn't a real calendar date.
- 3e2cd37: **Breaking:** the envelopes take X12's names (RFC 00003, decision 10), so the API says what the X12 standard, the glossary and the issue kinds say. Each envelope's `name` and its exported constant change:

  | Before                                     | After                                                              |
  | ------------------------------------------ | ------------------------------------------------------------------ |
  | `exchange` / `exchangeSpec`                | `interchange` / `interchangeEnvelope`                              |
  | `batch` / `batchSpec`                      | `functional-group` / `functionalGroupEnvelope`                     |
  | `document` / `documentSpec`                | `transaction-set` / `transactionSetEnvelope`                       |
  | `exchange-receipt` / `exchangeReceiptSpec` | `interchange-acknowledgment` / `interchangeAcknowledgmentEnvelope` |

  The `EnvelopeSpec` type and `standardEnvelopeSpecs` keep their names. `parseEnvelopes`'s messages use the new names, for example "GS must sit inside interchange". The old names aren't kept as aliases.

  **Breaking:** `parseEnvelopes` reports faults as issues instead of throwing (RFC 00003, decision 5). It takes the segments `readSegments` yields, with their positions, and returns `{ value, issues }`, the new `ParseResult` type: `value` holds the envelopes read, and `issues` an `X12Issue` for each fault, with where it is. An envelope in the wrong place, a closer out of order or a segment outside every envelope is `unknown-segment`, with the envelope segments `allowed` there, and reading goes on; an envelope still open at the end is one `truncated` issue. `Envelope`'s segments are now `PositionedSegment`s. It still checks nesting only.

  **Breaking:** `splitSegments` is removed. It took the terminator as an argument instead of reading it from ISA, and trimmed all whitespace around each segment, which drops spaces and tabs that are data. Use `readSegments` instead. `parseSegment` stays.
- 15d3f29: Add `readIsa`, which reads the delimiters from an interchange's ISA (RFC 00003, decision 3):
  - The element separator is the character after `ISA`. The 16 elements are found by counting separators, not by fixed positions. ISA11 gives the repetition separator, ISA16 the component separator, and the character after ISA16 the segment terminator, returned as `Delimiters`.
  - An ISA that isn't 106 characters long, such as one with ISA06 unpadded, is still read, with an `invalid-isa-length` issue.
  - It stops with one issue at a byte-order mark (`bom`), at delimiters that are letters, digits, spaces, repeated or found in ISA's data (`invalid-delimiters`), and at an ISA12 other than `00501` (`unsupported-version`).
  - It returns `incomplete` when the text ends before the ISA does.
- c9e6e9f: Add the issue types that parsers report instead of throwing (RFC 00003, decision 5):
  - `X12Issue`: one problem in a file, with its `kind`, `severity`, `segment`, `element`, `loop`, `expected`, `allowed`, `actual`, `message` and its position (`offset`, `segmentNumber`, `transactionSetSegmentNumber`). `severity` is always `'error'` for now.
  - `IssueKind` and `issueKinds`: every kind of issue, the fixtures' `.error.json` kinds plus `invalid-delimiters`, `invalid-isa-length`, `unsupported-version`, `unsupported-loop` and `invalid-date`.
  - `X12Error`: what `parse` throws, holding the whole issue list.
- afff2f8: Add the transaction set spec types and the loop matcher (RFC 00003, decision 4):
  - `TransactionSetSpec`, `LoopSpec`, `SegmentUse`, `ElementSpec`, `ElementType` and `Qualifier`: generic types for the structure an implementation guide defines, written in advance by each transaction set's package. A loop lists its segments and child loops in the guide's order, opener first; a qualifier tells apart uses of the same segment, such as `NM1*IL` and `NM1*70`. Each entry may carry a `source`, the guide row or map it comes from.
  - `LoopMatcher` and `matchLoops`: place a transaction set's segments in the loops of its spec, one segment at a time and with no lookahead, into a tree of `Loop` and segments. A segment the spec doesn't allow where it sits, or one past its `max`, is an `unknown-segment` issue listing the segments `allowed` there; it is kept in the tree, and matching goes on in the same loop.
- 033c949: Add `readSegments`, which reads X12 text into its segments with the delimiters its ISA declares (RFC 00003, decisions 3 and 7). It takes the text as chunks of any size and yields the delimiters, the ISA's issues, then each segment with its elements, `offset` and `segmentNumber`. Text left after the last terminator comes last, as `unterminated`. One CR, LF or CRLF right after a terminator is skipped; nothing else is trimmed, so a space or a tab in an element is data. Splitting the text into chunks anywhere, inside ISA or between a CR and its LF included, gives the same result as reading it whole.
- a87b324: Skip the loops a spec recognizes but doesn't read (RFC 00003, decision 6):
  - A `LoopSpec` with the new `unsupported: true` needs to hold only its opener.
  - When such a loop opens, `LoopMatcher` and `matchLoops` report one `unsupported-loop` issue that names the loop. They keep every segment after the opener in that loop, with no check and no issue, until a segment opens a loop at the same level or higher.

## 0.2.0

### Minor Changes

- b984dfd: Add `parseSegment` and `parseEnvelopes`, with specs for the exchange (`ISA`/`IEA`), batch (`GS`/`GE`), document (`ST`/`SE`) and exchange receipt (`TA1`) envelopes.

## 0.1.0

### Minor Changes

- claim the scope
