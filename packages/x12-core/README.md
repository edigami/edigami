# @edigami/x12-core

Shared building blocks for reading ANSI X12 EDI: the parts every X12 file has, whatever its transaction set. A package for one transaction set builds on them: [`@edigami/x12-834`](https://github.com/edigami/edigami/blob/main/packages/x12-834/README.md) reads 834 files with them. It is ESM only, has no dependency, and runs on Node.js 20+, Deno, Bun and browsers.

Most callers want a transaction set package rather than this one. The design is in [RFC 00003](https://github.com/edigami/edigami/blob/main/docs/rfc/00003-x12-834-parser.md), decisions 1 to 5 and 10.

## Install

```sh
npm install @edigami/x12-core
```

It is also on JSR: `npx jsr add @edigami/x12-core`.

## The reader

- `readIsa(text)` reads the ISA at the start of the text and returns an `IsaReading`, whose `status` is `read`, with the ISA and its `Delimiters` (element, repetition, component and segment), `stopped`, with the issue that stops reading, or `incomplete` when the text ends inside ISA. The element separator is the character right after `ISA`, and the 16 elements are found by counting separators, so an ISA that isn't padded to 106 characters is still read, with an `invalid-isa-length` issue. Only interchange version `00501` is read.
- `readSegments(chunks)` is a generator that reads X12 text, given in chunks of any size, into `ReaderItem`s: the delimiters once, ISA's issues, then each segment as a `PositionedSegment`, with its `offset` in the text and its `segmentNumber` in the file, and last any text after the final terminator. Chunks may split the text anywhere; the result is the same as for the whole text. One line break after a terminator is layout and is skipped; nothing else is trimmed.
- `parseSegment(text, separator)` splits one segment's text into a `Segment`: its `id` and its `elements`, each kept exactly as sent. Components and repetitions are never split up front: only the spec says which elements have them.

## The envelopes

An `EnvelopeSpec` describes one kind of envelope: the segment that opens it, the one that closes it, the envelope it sits in, the closer's element that counts what it holds, and the control number the closer repeats. The four X12 defines are exported, and `standardEnvelopeSpecs` lists them all:

| Envelope                            | `name`                       | Segments      |
| ----------------------------------- | ---------------------------- | ------------- |
| `interchangeEnvelope`               | `interchange`                | `ISA` … `IEA` |
| `functionalGroupEnvelope`           | `functional-group`           | `GS` … `GE`   |
| `transactionSetEnvelope`            | `transaction-set`            | `ST` … `SE`   |
| `interchangeAcknowledgmentEnvelope` | `interchange-acknowledgment` | `TA1`, alone  |

`parseEnvelopes(segments, specs, textLength)` nests segments into `Envelope`s, each with its `opener`, its `closer` and its `content`. It checks that each envelope sits where its spec says, the SE, GE and IEA counts, and the control numbers, and reports a text that ends with an envelope still open as `truncated`.

## The spec types

A transaction set package describes its implementation guide as data, written in advance by hand: a `TransactionSetSpec` names the transaction set (ST01) and the guide (ST03 and GS08), and lists what sits between its `ST` and `SE`.

- `LoopSpec`: a loop, with its ID in `loop`, its content in the guide's order and its child loops. Its first entry is the segment that opens it. A loop marked `unsupported` is recognized but not read.
- `SegmentUse`: a segment where it's used, with how often it may repeat there, the `Qualifier` that tells it from another use of the same segment (`NM1*IL` from `NM1*70`), and the elements something reads or checks.
- `ElementSpec`: one element or component, with its `position`, its `ElementType` (`ID`, `AN`, `DT`, `TM`, `N0`, `R` or `composite`), its `codes`, for a code list, and its `description`, used in issue messages.

With a spec:

- `matchLoops(segments, spec, opener)` places a transaction set's segments in their loops: a tree of `Loop`s and segments, each `LoopContent`. A segment that fits nowhere is `unknown-segment`; the matcher stays in its loop, so the next segment is judged as if it weren't there.
- `LoopMatcher` does the same one segment at a time, with no look-ahead: `push` places a segment and returns its issues, and `content` holds what has been placed so far.
- `checkElements(segment, use, context)` checks a segment's elements against the ones its use lists: an `ID` element must hold one of its codes (`invalid-code`), and a date must be a real calendar date (`invalid-date`). `matchLoops` calls it for each segment it places; an `ElementContext` gives the issues their loop and number in the transaction set.
- `toIsoDate(text)` turns a `CCYYMMDD` date into an ISO string, such as `2027-01-01`, or `undefined` when it isn't a real date.

## Issues

Nothing here throws for bad data. Each function returns its issues, alone or with what it read in a `ParseResult`, `{ value, issues }`, or yields them, so a caller sees every problem in one pass.

- `X12Issue`: one problem, with its `kind`, its `severity` (always `'error'` for now), the `segment` and `element`, the `loop`, what the file has (`actual`), the one right value (`expected`) or the values allowed there (`allowed`), a plain-English `message`, and its position: the `offset` in the text, the `segmentNumber` in the file and the `transactionSetSegmentNumber`.
- `IssueKind`, and `issueKinds`, the list of every kind.
- `X12Error`: what a `parse` function throws when a file has any issue. Its `issues` holds the whole list.
