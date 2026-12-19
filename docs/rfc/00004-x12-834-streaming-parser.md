# 00004 — Streaming the 834 parser

> **Status: ACCEPTED** (2026-12-19). The design is settled; the work is split into steps in the [streaming plan](../plans/x12-834-streaming.md), and what is still ahead is in [Follow-ups](#follow-ups) ([RFC statuses](README.md#status)).

The streaming API that [RFC 00003](00003-x12-834-parser.md), decision 7, left as a follow-up: reading an 834 whose text arrives in pieces, and handing the caller one member at a time, so a file of any size takes memory for one member, not for the whole file. It also settles the faker's chunked output, which [RFC 00002](00002-x12-834-faker.md), decision 11, deferred until this API exists, and the streamed large files of [RFC 00001](00001-fixtures-as-test-data-source.md#large-files).

## Context

What exists today:

- `x12-core`'s `readSegments(chunks: Iterable<string>)` is a generator that reads text in chunks of any size, split anywhere, into segments. The chunk-boundary guard (RFC 00003, decision 7) tests that every split gives the same result as the whole text. But it pulls its chunks from a synchronous `Iterable`, so it can't wait for a chunk that hasn't arrived.
- `parseEnvelopes` takes every segment and returns the whole envelope tree, and checks each envelope's count and control number when its closer arrives. It keeps every segment of every envelope.
- `LoopMatcher` is already push-based: `push(segment)` places one segment and returns its issues. But its `content` keeps every loop it has placed, so every member stays in memory until the set ends.
- `x12-834`'s `tryParse(text)` reads every segment into an array, builds the envelope tree, matches each transaction set's loops, maps the tree into the model, and sorts the issues by offset. Its result is the whole file.
- A 10,000-member file (2.4 MB) parses in about 200 ms (`large-file.test.ts`). The faker builds it as one string: `serialize` joins every segment.

Constraints settled elsewhere:

- Published packages use only the ES2022 library, with no DOM or Node.js types, and run on Node.js 20+, Deno, Bun and browsers ([tech stack](../architecture/tech-stack.md)). `ReadableStream` and `TextDecoderStream` are DOM types, so a package can't name them.
- Faults are issues, not exceptions; a function that never throws for bad data is a `try…` function (RFC 00003, decision 5).
- The faker must not depend on `@edigami/*` (RFC 00002, decision 2).

## Decisions

### 1. Input: strings, as an `AsyncIterable` or an `Iterable`

- `tryParseStream(source)` takes `AsyncIterable<string> | Iterable<string>`: chunks of text, split anywhere.
- A web `ReadableStream` of strings is an `AsyncIterable` on Node.js 20+, Deno, Bun and most browsers, so a caller passes one as it is: `tryParseStream(response.body.pipeThrough(new TextDecoderStream('utf-8', { ignoreBOM: true })))`. The README gives a five-line adapter over `getReader()` for a runtime whose `ReadableStream` isn't iterable yet. The package names neither type.
- **Text, not bytes:** the caller decodes, as for `tryParse`. Offsets stay in UTF-16 code units, as `tryParse` gives them.
- **The README warns about the BOM:** `TextDecoder` and `TextDecoderStream` drop a leading byte order mark unless `ignoreBOM` is `true`, and then the `bom` issue `tryParse` would give never fires.
- Considered and turned down:
  - **`Uint8Array` input:** the parser would have to choose an encoding, and its offsets would no longer match `tryParse`'s.
  - **A `ReadableStream` parameter:** the type is DOM-only (see Context), and an async iterable covers it.
  - **Node.js streams:** a Node `Readable` is already an `AsyncIterable`, of strings once `setEncoding` is called.

### 2. Output: an async generator of items, in file order

`tryParseStream` returns an `AsyncGenerator<Enrollment834Item>`:

```ts
type Enrollment834Item =
  | {
      readonly type: 'transaction-set';
      readonly transactionSet: BenefitEnrollmentHead;
    }
  | { readonly type: 'member'; readonly member: Member }
  | { readonly type: 'issue'; readonly issue: X12Issue };

/** A transaction set without its members: BGN, REF*38, 1000A, 1000B and 1000C. */
type BenefitEnrollmentHead = Omit<BenefitEnrollment, 'members'>;
```

- **One `transaction-set` item per 834 transaction set,** yielded when its first loop 2000 opens, or at its SE when it has no member. Its members follow it. The next `transaction-set` item, or the end of the stream, ends that set.
- **One `member` item per loop 2000,** yielded when the member is complete: when the next INS arrives, or when the set ends. `Member` is the type `tryParse` gives, mapped by the same code.
- **Issues are items too,** yielded as soon as they are found. A segment's issues come before the member that holds it.
- **`for await` sets the pace:** the generator reads the next chunk only when the caller asks for the next item. A caller that stops early with `break` ends the source too, because `for await` calls the source's `return()`.
- **Memory holds one chunk, one member and the open envelopes,** not the file: no segment is kept once its member or header has been mapped.
- **The source's own errors are thrown,** for example a network failure, as `for await` throws them. Bad X12 never throws (decision 4).
- Considered and turned down:
  - **One item per transaction set, with its members:** a single 834 often holds the whole file in one set, so this holds the whole file in memory.
  - **Callbacks or events:** harder to use than an iterator, and they give no back-pressure (RFC 00003, decision 7).
  - **A synchronous streaming API too:** an async generator accepts a synchronous `Iterable`, and `tryParse` stays for whole strings.

### 3. Issues found after the members: the stream's end is the verdict

The SE count, the GE and IEA counts and control numbers, and `truncated` can only be checked after every member of the set or file has been handed out.

- **They come as `issue` items after the last member they cover:** SE's after the set's last member, GE's and IEA's after that, and `truncated` last of all.
- **A member is final when it is yielded,** and no later item changes it. But the file is only known to be whole and correct when the stream has ended with no error issue.
- **The README says what this means for a caller who applies members as they arrive,** for example to a database. It can stage them and commit only once the stream ends cleanly. Or it can apply them and reconcile, because an 834 file can be resent. Choosing between those is the caller's business, not the parser's.
- **The same result as `tryParse`:** collecting every item gives the same file. Put each member under the `transaction-set` item before it, and sort the issues by offset, as `tryParse` does, and the result deep-equals `tryParse` on the same text. A test checks this for every fixture and every chunk split of the chunk-boundary guard.
- Considered and turned down:
  - **Holding the members back until the set's SE:** it brings back the whole-set memory that decision 2 removes.
  - **A summary item at the end:** the end of the stream already says it, and the caller has seen every issue.

### 4. Names and strictness: `tryParseStream`, no `parseStream`

- **`tryParseStream`, exported by `@edigami/x12-834`,** after `tryParse`: it never throws for bad data.
- **No strict `parseStream`:** `parse` throws when there is any issue, but a stream has handed out members before it learns of a count issue at SE, so a throw comes too late to protect them. A caller who wants to stop at the first error breaks out of the loop when an `issue` item has severity `error`; the README shows how.
- **`Enrollment834Item` and `BenefitEnrollmentHead` are exported types.**

### 5. One core for both APIs

`tryParse` and `tryParseStream` share every step, so they can't drift apart:

- **`x12-core`'s reader becomes push-based inside:** a `SegmentReader` with `push(chunk)` and `end()`, each returning the `ReaderItem`s it completes. `readSegments` stays, a loop over it, and the chunk-boundary guard runs on both.
- **`x12-core` gains an `EnvelopeMatcher`,** built like `LoopMatcher`: `push(segment)` returns the issues and the envelopes that open or close, and keeps only the open envelopes' counts and control numbers, never their segments. `parseEnvelopes` keeps its signature and result, rebuilt on it.
- **`LoopMatcher` can hand over a closed loop:** a new method returns the loops with a given ID that have closed and drops them from `content`, so `x12-834` takes each loop 2000 when the next segment outside it arrives.
- **`x12-834` maps a head and one member at a time:** the code that maps a transaction set splits into its head (BGN to 1000C) and its members. `tryParse` keeps returning the whole file, now by collecting the same steps.
- These are additions to `x12-core`, and none changes an existing export's behavior, so both packages get a minor changeset.
- Considered and turned down:
  - **A separate streaming parser:** two readers to keep in step, the risk decision 7 of RFC 00003 avoided by keeping the reader incremental.
  - **Building `tryParse` on `tryParseStream`:** it would make `tryParse` async, which RFC 00003, decision 7, turned down.

### 6. Faker: chunked output, one string per segment

- **The faker adds `serializeChunks(segments, delimiters, layout)`,** a generator that yields one string per segment, its terminator and line break included, with the BOM before the first when the layout asks for it. `serialize` becomes its join, so the bytes don't change and no fixture changes.
- **Large-file tests feed the chunks straight to `tryParseStream`,** so the file is never one string.
- **The builder still holds the model.** A 10,000-member model is a few megabytes, and no test needs more. A builder that generates members lazily is left out until a test needs a file too large to hold.
- This settles RFC 00002, decision 11, and RFC 00001's "Streamed large files" row once it is built.

### 7. Tests

- **Same as `tryParse`:** for every valid and invalid fixture, the collected stream equals `tryParse` (decision 3), read whole, one character at a time, and at the chunk-boundary guard's awkward splits.
- **Order:** each member after its `transaction-set` item, a segment's issues before its member, and SE, GE, IEA and `truncated` issues after the members they cover, each in a test of its own.
- **It streams:** a source that throws if read past a given chunk shows that the first member is yielded before the source is read to its end, and a `break` after the first member calls the source's `return()`.
- **Large file:** the 10,000-member file, fed as `serializeChunks`, gives 10,000 members and no issue, in a time budget the plan sets from measurements, as `large-file.test.ts` does for `tryParse`.
- **Inputs:** an `Iterable<string>`, an async generator, and a `ReadableStream` on the Node.js test runner, piped through `TextDecoderStream` with `ignoreBOM: true`, which gives the BOM fixture its `bom` issue.

## Open questions

None. Each decision was proposed with a recommendation and accepted as written on 2026-12-19.

## Follow-ups

Work this RFC describes that is still ahead ([RFC statuses](README.md#moving-between-states)).

| Follow-up                                                                   | Trigger                               | Tracked in                            |
| --------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------- |
| Build decisions 1–7                                                         | This RFC is accepted                  | [Plan](../plans/x12-834-streaming.md) |
| A faker builder that generates members lazily, for files too large to hold  | A test needs a file too large to hold | —                                     |
| A strict streaming variant that throws, if callers ask for one (decision 4) | A user asks for it                    | —                                     |
