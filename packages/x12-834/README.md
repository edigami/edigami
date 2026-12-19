# @edigami/x12-834

Reads ANSI X12 834 Benefit Enrollment and Maintenance files, implementation guide `005010X220A1`, into a typed model, and lists every issue it finds in a file. It is ESM only, has no dependency but [`@edigami/x12-core`](https://github.com/edigami/edigami/blob/main/packages/x12-core/README.md), and runs on Node.js 20+, Deno, Bun and browsers.

The design, and why each choice was made, is in [RFC 00003](https://github.com/edigami/edigami/blob/main/docs/rfc/00003-x12-834-parser.md).

## Install

```sh
npm install @edigami/x12-834
```

It is also on JSR: `npx jsr add @edigami/x12-834`.

## Quick start

`tryParse` takes the whole file as a string. It returns the model and the list of issues, and never throws for bad data:

```ts
import {
  insuranceLineCodes,
  maintenanceTypeCodes,
  tryParse,
} from '@edigami/x12-834';

/**
 * Describes an 834 file in plain words: one line per member, then one line
 * per issue. `text` is the whole file, read as a string.
 */
export function describe834(text: string): string[] {
  // tryParse never throws for bad data: it reads what it can, and lists
  // every issue it finds, in the order of the text.
  const { value, issues } = tryParse(text);
  const lines: string[] = [];
  for (const set of value.transactionSets) {
    for (const member of set.members) {
      const { first, last } = member.name;
      const who = member.subscriber ? 'subscriber' : 'dependent';
      // Codes stay as sent, such as `021`; the code tables name them.
      const change =
        maintenanceTypeCodes[member.maintenanceType] ?? member.maintenanceType;
      const coverages = member.coverages.map((coverage) => {
        const line =
          insuranceLineCodes[coverage.insuranceLine] ?? coverage.insuranceLine;
        // A D8 date is an ISO string; an RD8 period is `{ start, end }`.
        const start =
          typeof coverage.start === 'object'
            ? coverage.start.start
            : coverage.start;
        return start === undefined ? line : `${line} from ${start}`;
      });
      lines.push(
        `${first ?? ''} ${last}, ${who}: ${change}; ${coverages.join(', ')}`,
      );
    }
  }
  for (const issue of issues) {
    lines.push(
      `${issue.kind} at ${issue.element ?? issue.segment}, segment ${issue.segmentNumber}: ${issue.actual}`,
    );
  }
  return lines;
}
```

For a file that adds a subscriber and three dependents to a health plan, it gives:

```text
TESTGOLF TESTPINE-CEDAR, subscriber: Addition; Health from 2027-01-01
TESTFOXTROT TESTPINE-CEDAR, dependent: Addition; Health from 2027-01-01
TESTLIMA TESTPINE-CEDAR, dependent: Addition; Health from 2027-01-01
TESTTANGO TESTPINE-CEDAR, dependent: Addition; Health from 2027-01-01
```

For a file whose second coverage has the insurance line `XYZ`, which isn't a code HD03 allows, it still reads every member, and adds the issue:

```text
TESTGOLF TESTPINE-CEDAR, subscriber: Change; Health from 2026-01-01, XYZ from 2027-01-01
TESTFOXTROT TESTPINE-CEDAR, dependent: Change; Health from 2026-01-01, Health from 2027-01-01
invalid-code at HD03, segment 18: XYZ
```

Both files are synthetic fixtures of this repo: `add-subscriber-with-dependents.x12` and `invalid-code-hd03-second-coverage.x12`, in `fixtures/x12/834/005010X220A1/`.

## `parse` and `tryParse`

- `tryParse(text)` returns `{ value, issues }`. `value` holds everything that could be read, even when there are issues. It throws only for a programmer error, such as an argument that isn't a string.
- `parse(text)` returns `{ value }` when there is no issue, and otherwise throws an `X12Error` whose `issues` holds the whole list, so catching it loses nothing. Every issue is an error in v1, so `parse` throws on any of them.

```ts
import { type Enrollment834File, parse, X12Error } from '@edigami/x12-834';

/**
 * Reads an 834 file that must have no issue at all. Returns its model, or
 * `undefined` after passing each issue's message to `report`.
 */
export function readStrictly(
  text: string,
  report: (message: string) => void,
): Enrollment834File | undefined {
  try {
    return parse(text).value;
  } catch (error) {
    // parse throws an X12Error holding every issue tryParse would return.
    // Anything else is a bug, not bad data, so let it through.
    if (!(error instanceof X12Error)) throw error;
    for (const issue of error.issues) report(issue.message);
    return undefined;
  }
}
```

`X12Error`, `issueKinds` and the types `X12Issue`, `IssueKind` and `ParseResult` come from `@edigami/x12-core`, and this package exports them too, so one import is enough.

## What it reads

- **The interchange:** ISA, GS, ST and their closers SE, GE and IEA, with their counts and control numbers checked. A file may hold several functional groups and transaction sets; `value.transactionSets` has one entry per 834, in file order.
- **Delimiters:** read from ISA, never assumed: the element separator right after `ISA`, ISA11 the repetition separator, ISA16 the component separator and the character after it the segment terminator. Segments may be one per line (CRLF or LF) or all on one line. Nothing else is trimmed: a space inside an element is data.
- **Versions:** interchange version `00501` (ISA12) and guide `005010X220A1` (GS08 and ST03).
- **The model:** each `BenefitEnrollment` has

  | Field     | From                                                                     |
  | --------- | ------------------------------------------------------------------------ |
  | `header`  | BGN, and the REF\*38 policy number                                       |
  | `sponsor` | loop 1000A, `N1*P5`                                                      |
  | `payer`   | loop 1000B, `N1*IN`                                                      |
  | `brokers` | loop 1000C, `N1*BO` or `N1*TV`, and its 1100C account (`ACT`), when sent |
  | `members` | loop 2000, one entry per `INS`                                           |

  Each member has its relationship, maintenance type and reason, IDs, name, address and demographics (2100A), and, when the file sends them, its other `references` (2000 REF), its maintenance effective date and Medicaid begin and end dates (2000 DTP\*303, \*473 and \*474), its address's `location` (2100A N405 and N406, such as a county), its `contact` phone numbers and email (2100A PER), its `income` (2100A ICM), `amounts` (2100A AMT), `health` (2100A HLH) and `languages` (2100A LUI), its `incorrect` name and IDs (2100B), `mailingAddress` (2100C), `disabilities` (2200) and `reportingCategories` (2700 and 2750). Its `coverages` (2300) hold each plan with its dates and, when the file sends them, its `amounts` (2300 AMT); its `providers` (2310), each with its role, name, ID and address, and its `contact` (PER) and `change` (PLA) when sent; and its `otherInsurance` (2320), each other policy's payer order, policy number, coordination, dates, `serviceTypes` (COB04) and `references` (REF), with its `insurers` (2330), each with its name, ID, address and `contact` (PER).

  Field names follow the [glossary](https://github.com/edigami/edigami/blob/main/docs/x12-834-faker/concepts/glossary.md): `maintenanceType`, `insuranceLine`, `coverageLevel` and so on.
- **Codes stay as sent:** `'021'`, not `'addition'`, so the model never loses information to an interpretation. The tables `actionCodes` (BGN08), `maintenanceTypeCodes` (INS03), `genderCodes` (DMG03) and `insuranceLineCodes` (HD03) give each code's name: `insuranceLineCodes.HLT` is `'Health'`.
- **Dates** are ISO strings, such as `'2027-01-01'`, for `D8`, and `{ start, end }` for an `RD8` period. A date that isn't a real calendar date keeps its text as sent, with an `invalid-date` issue.
- **The loop tree:** `benefitEnrollmentSpec` is the spec the parser reads with. Pass it to `matchLoops` from `@edigami/x12-core` to get every segment of a transaction set in its loop, with its elements and position, the segments the model doesn't map included.

## Issues

Each issue has a `kind`, a `severity` (always `'error'` in v1), the `segment` and, for an element, the `element`, such as `HD03` or `DMG05-2` for a component. Inside a transaction set it has the `loop`. It also holds what the file has in `actual`, the one right value in `expected` when there is one, and the codes or segments allowed there in `allowed`. Its position is the `offset` in the text, the `segmentNumber` in the file and the `transactionSetSegmentNumber`, counted as SE01 counts. Its `message` is plain English, and may be reworded in any release.

The parser reports each fault once, and goes on reading while the rest of the file still makes sense:

| Kind                                                                                                          | What it means                                                               | Reading after it                        |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------- |
| `bom`                                                                                                         | The text starts with a byte-order mark, not `ISA` (see below)               | Stops                                   |
| `invalid-delimiters`                                                                                          | The ISA's delimiters clash with each other or with its data                 | Stops                                   |
| `unsupported-version`                                                                                         | ISA12 isn't `00501`, or GS08 or ST03 isn't `005010X220A1`                   | Stops for ISA12; skips the group or set |
| `truncated`                                                                                                   | The text ends before its IEA does                                           | The end                                 |
| `invalid-isa-length`                                                                                          | The ISA isn't the 106 characters the standard fixes; it's read all the same | Goes on                                 |
| `se-count-mismatch`, `ge-count-mismatch`, `iea-count-mismatch`                                                | SE01, GE01 or IEA01 isn't the count of what the envelope holds              | Goes on                                 |
| `transaction-control-number-mismatch`, `group-control-number-mismatch`, `interchange-control-number-mismatch` | SE02, GE02 or IEA02 doesn't repeat its opener's control number              | Goes on                                 |
| `unknown-segment`                                                                                             | A segment the guide doesn't allow where it sits                             | Goes on, in the loop it was in          |
| `unsupported-loop`                                                                                            | A loop the guide defines but v1 doesn't read (see below)                    | Skips the loop                          |
| `invalid-code`                                                                                                | BGN08, INS03, DMG03 or HD03 isn't in its code list                          | Goes on                                 |
| `invalid-date`                                                                                                | A date that isn't a real calendar date                                      | Goes on                                 |

## A byte-order mark is an issue

The parser takes a string, so how the file was decoded matters. A UTF-8 byte-order mark before `ISA` is the `bom` issue, and nothing more is read:

- `readFile(path, 'utf8')` in Node.js keeps the mark, as U+FEFF at the start of the string, so the parser reports it.
- `new TextDecoder().decode(bytes)` removes it by default, so the parser never sees it. Pass `{ ignoreBOM: true }` to keep it.

The issue's `actual` is the mark as its UTF-8 bytes, `EF BB BF`, whichever way the text was decoded.

## What v1 doesn't read

- **Some loops:** 2100E–H (the member's school, custodial parent, responsible person and drop-off location). Each is recognized by its opening segment, reported once as `unsupported-loop`, and skipped up to the next segment that opens a loop at its level or higher. The message says the gap is the parser's, not the file's.
- **Some member and coverage data:** loop 2100D (the member's employer: NM1, PER, N3 and N4) is kept in the loop tree, but the model doesn't map it. EC (employment class) in loop 2100A and IDC (identification card) in loop 2300 aren't accepted yet, so each is an `unknown-segment` issue.
- **Other versions:** interchange version `00401`, and other 834 guides.
- **More code lists:** only BGN08, INS03, DMG03 and HD03 are checked against their codes, besides the qualifiers that tell loops apart.
- **A delimiter inside data:** X12 has no escape character, so this is the sender's mistake. Such an element reaches the model unsplit, with no issue.
- **Warnings:** every issue is an error. The `severity` field is there so warnings can come later without a breaking change.
- **Streaming:** v1 reads a whole string at once. A streaming API is planned on the same reader.
- **Anything else:** writing X12, 999 and TA1 acknowledgments, business-rule checks and other transaction sets.
