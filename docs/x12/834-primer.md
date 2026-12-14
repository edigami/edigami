# An 834 primer

What an X12 834 file is and how to read one, for anyone working on this project. It ends with a [sample file](#a-sample-read-line-by-line), explained line by line.

The [faker glossary](../x12-834-faker/concepts/glossary.md) defines every term used here in more detail.

## What an 834 is

[X12](../x12-834-faker/concepts/glossary.md#x12) is a family of text formats for business documents, used across US healthcare. Each document type is a transaction set with a number. The **834**, Benefit Enrollment and Maintenance, tells an insurance carrier who is enrolled in which plan.

Two parties exchange it:

- the **sponsor**, usually an employer, sends it. In our fixtures that is the Washington State Health Care Authority (HCA), which runs benefits for public employees (PEBB).
- the **payer**, the carrier that provides the coverage, receives it. For example a medical, dental or vision carrier.

An 834 says what changed, for example a new employee enrolling, a baby joining a parent's plan or someone leaving. Or it lists everyone enrolled, so the carrier can compare it with its own records.

## Implementation guides

X12 publishes the 834's rules in a technical report type 3 ([TR3](../x12-834-faker/concepts/glossary.md#tr3)), also called the implementation guide. The 5010 version this project uses is `005010X220A1`, and files name it in GS08 and ST03.

Each sponsor also publishes a [companion guide](../x12-834-faker/concepts/glossary.md#companion-guide), which narrows the TR3 down: which optional parts it sends and which codes it uses. Our fixtures follow the HCA PEBB/SEBB guide.

Neither kind of guide's sample files are copied into this repo: their licenses don't allow it. Every fixture here is synthetic, written for this project ([RFC 00001](../rfc/00001-fixtures-as-test-data-source.md)).

## Segments, elements and delimiters

An X12 file is plain text made of **segments**. A segment is one record: a two- or three-letter ID, then its **elements**, the values. Delimiters separate them:

| Delimiter            | Usual character | Separates                                 |
| -------------------- | --------------- | ----------------------------------------- |
| Segment terminator   | `~`             | one segment from the next                 |
| Element separator    | `*`             | the elements of a segment                 |
| Component separator  | `:`             | the parts of a composite element          |
| Repetition separator | `^`             | the repeats of an element that can repeat |

For example, `DMG*D8*19780717*M~` is a DMG (demographics) segment with three elements: DMG01 `D8` (the date format), DMG02 `19780717` (a birth date) and DMG03 `M` (gender). Elements are named by segment ID and position, from 01.

An empty element is just two separators in a row: `INS*Y*18*001*XN*A***AC~` leaves INS06 and INS07 empty. Trailing empty elements are left out.

The file chooses its own delimiters. The first segment, ISA, has a fixed width, so a reader finds the delimiters at known positions before it knows anything else. A newline after each `~` is optional, so a parser must handle a file with every segment on one line.

## Envelopes

Segments nest in three envelopes, each with a header, a trailer and a control number the trailer repeats:

```text
ISA  interchange header: who sends it to whom, when, and the delimiters
  GS   functional group header: a group of transaction sets of one kind
    ST   transaction set header: one 834
      …    the 834's own segments
    SE   transaction set trailer: segment count, ST's control number
  GE   functional group trailer: transaction set count, GS's control number
IEA  interchange trailer: group count, ISA's control number
```

One interchange can hold several groups and one group several transaction sets. The counts in the trailers let a reader check that nothing was lost.

## Inside an 834

After ST, the 834 has a header, then one block per member.

**Header.** BGN gives the file's reference, date and time, and in BGN08 what kind of file it is:

- a [changes-only file](../x12-834-faker/concepts/glossary.md#changes-only-file) (`2`) sends only what changed since the last file.
- an [audit file](../x12-834-faker/concepts/glossary.md#audit-file) (`4`) sends every enrolled member.

Then two `N1` segments name the sponsor (`N1*P5`) and the payer (`N1*IN`).

**Members.** A [member](../x12-834-faker/concepts/glossary.md#member) is one person, either the [subscriber](../x12-834-faker/concepts/glossary.md#subscriber) (the employee) or a [dependent](../x12-834-faker/concepts/glossary.md#dependent). Dependents follow their subscriber. Each member is a group of segments called a [loop](../x12-834-faker/concepts/glossary.md#loop), with loops inside it:

| Loop  | First segment | Holds                                                          |
| ----- | ------------- | -------------------------------------------------------------- |
| 2000  | `INS`         | who the member is in the household, and what happened to them  |
| 2100A | `NM1*IL`      | the member's name, ID, address and birth date                  |
| 2300  | `HD`          | one coverage: line of business, plan, coverage level and dates |

A loop has no closing segment. It ends where a segment starts the next loop.

**Maintenance types** say what happened, for a member in INS03 and for a coverage in HD01: `021` addition, `001` change, `024` cancellation or termination and `030` audit. INS04 says why, for example `28` initial enrollment or `02` birth.

## A sample, read line by line

<!-- BEGIN GENERATED: `pnpm fixtures` writes this block from packages/x12-834-faker/src/primer.ts. Do not edit it by hand. -->

This is [`fixtures/x12/834/005010X220A1/valid/add-dependent-to-subscriber.x12`](../../fixtures/x12/834/005010X220A1/valid/add-dependent-to-subscriber.x12), the fixture of scenario `add-dependent-to-subscriber`: An enrolled employee's newborn joins their health coverage, which moves from employee only to employee and children, in a changes-only file.

It has one segment per line, which X12 allows but doesn’t require: many files put every segment on one line.

```text
ISA*00*          *00*          *ZZ*EDIGAMI-HCA    *ZZ*EDIGAMI-UMP    *261210*0930*^*00501*000000001*0*T*:~
GS*BE*EDIGAMI-HCA*EDIGAMI-UMP*20261210*0930*1*X*005010X220A1~
ST*834*0001*005010X220A1~
BGN*00*EDIGAMI-0004*20261210*0930****2~
REF*38*EDIGAMI-UMP-POLICY~
N1*P5*EDIGAMI TEST SPONSOR*FI*EDIGAMI-HCA~
N1*IN*EDIGAMI TEST PAYER*FI*EDIGAMI-UMP~
INS*Y*18*001*XN*A***AC~
REF*0F*922144398~
REF*1L*EDIGAMI-GROUP-1~
NM1*IL*1*TESTPINE-CEDAR*TESTGOLF***II*34*922144398~
N3*1473 TESTPOPLAR PL~
N4*WENATCHEE*WA*98801~
DMG*D8*19780717*M~
HD*001**HLT*EDIGAMI-UMP-CLASSIC*ECH~
DTP*348*D8*20260101~
INS*N*19*021*02*A~
REF*0F*922144398~
REF*1L*EDIGAMI-GROUP-1~
NM1*IL*1*TESTPINE-CEDAR*TESTFOXTROT*P~
N3*1473 TESTPOPLAR PL~
N4*WENATCHEE*WA*98801~
DMG*D8*20261124*M~
HD*021**HLT*EDIGAMI-UMP-CLASSIC*ECH~
DTP*348*D8*20261124~
SE*24*0001~
GE*1*1~
IEA*1*000000001~
```

What each line says:

| Line | Segment   | Loop             | What it says                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | --------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `ISA`     | Interchange      | Interchange header: from `EDIGAMI-HCA` (ISA06, an ID the two parties agreed on) to `EDIGAMI-UMP` (ISA08, an ID the two parties agreed on), sent 261210 at 09:30 (ISA09–10, `YYMMDD` and `HHMM`), control number `000000001` (ISA13), test data (ISA15 `T`), no interchange acknowledgment (TA1) asked for (ISA14 `0`). Every ISA element has a fixed width, so the segment is always 106 characters. The character right after `ISA` sets the element separator (`*`), ISA11 the repetition separator (`^`), ISA16 the component separator (`:`), and the character after ISA16 the segment terminator (`~`). |
| 2    | `GS`      | Functional group | Group header: a group of benefit enrollment and maintenance transactions (GS01 `BE`) from `EDIGAMI-HCA` to `EDIGAMI-UMP`, sent 2026-12-10 at 09:30, control number `1` (GS06), following implementation guide `005010X220A1` (GS08).                                                                                                                                                                                                                                                                                                                                                                          |
| 3    | `ST`      | Transaction set  | Transaction set header: an `834` (ST01), control number `0001` (ST02), following guide `005010X220A1` (ST03).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4    | `BGN`     | Header           | Beginning segment: an original file (BGN01 `00`), reference `EDIGAMI-0004` (BGN02), created 2026-12-10 at 09:30. BGN08 `2` makes it a changes-only file: only what changed since the last file.                                                                                                                                                                                                                                                                                                                                                                                                               |
| 5    | `REF*38`  | Header           | Master policy number: `EDIGAMI-UMP-POLICY`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6    | `N1*P5`   | 1000A            | Sponsor: `EDIGAMI TEST SPONSOR` (N102), with ID `EDIGAMI-HCA` (N104), a federal taxpayer ID (N103 `FI`). A real file has a real ID here; fixtures use placeholders.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 7    | `N1*IN`   | 1000B            | Payer: `EDIGAMI TEST PAYER` (N102), with ID `EDIGAMI-UMP` (N104), a federal taxpayer ID (N103 `FI`). A real file has a real ID here; fixtures use placeholders.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 8    | `INS`     | 2000             | A new member starts: the subscriber (INS01 `Y`), self (INS02 `18`). What happened: change (INS03 `001`), for the reason notification only (INS04 `XN`). Benefit status active (INS05 `A`), employment status active (INS08 `AC`).                                                                                                                                                                                                                                                                                                                                                                             |
| 9    | `REF*0F`  | 2000             | Subscriber number: `922144398`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 10   | `REF*1L`  | 2000             | Group or policy number: `EDIGAMI-GROUP-1`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 11   | `NM1*IL`  | 2100A            | Member name: the insured or subscriber (NM101 `IL`), a person (NM102), last `TESTPINE-CEDAR`, first `TESTGOLF`, suffix `II` (NM103–107). Social Security number `922144398` (NM108 `34`, NM109).                                                                                                                                                                                                                                                                                                                                                                                                              |
| 12   | `N3`      | 2100A            | Street address: `1473 TESTPOPLAR PL`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 13   | `N4`      | 2100A            | City `WENATCHEE`, state `WA`, ZIP code `98801`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 14   | `DMG`     | 2100A            | Demographics: born 1978-07-17 (DMG02, a `D8` date: `CCYYMMDD`), male (DMG03 `M`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 15   | `HD`      | 2300             | A coverage: change (HD01 `001`) of health coverage (HD03 `HLT`), plan `EDIGAMI-UMP-CLASSIC` (HD04), for employee and children (HD05 `ECH`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 16   | `DTP*348` | 2300             | Coverage starts 2026-01-01.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 17   | `INS`     | 2000             | A new member starts: a dependent (INS01 `N`), the subscriber's child (INS02 `19`). What happened: addition (INS03 `021`), for the reason birth (INS04 `02`). Benefit status active (INS05 `A`).                                                                                                                                                                                                                                                                                                                                                                                                               |
| 18   | `REF*0F`  | 2000             | Subscriber number: `922144398`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 19   | `REF*1L`  | 2000             | Group or policy number: `EDIGAMI-GROUP-1`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 20   | `NM1*IL`  | 2100A            | Member name: the insured or subscriber (NM101 `IL`), a person (NM102), last `TESTPINE-CEDAR`, first `TESTFOXTROT`, middle `P` (NM103–107). No member ID: NM108–109 are left out, as for a newborn whose SSN isn’t on file yet.                                                                                                                                                                                                                                                                                                                                                                                |
| 21   | `N3`      | 2100A            | Street address: `1473 TESTPOPLAR PL`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 22   | `N4`      | 2100A            | City `WENATCHEE`, state `WA`, ZIP code `98801`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 23   | `DMG`     | 2100A            | Demographics: born 2026-11-24 (DMG02, a `D8` date: `CCYYMMDD`), male (DMG03 `M`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 24   | `HD`      | 2300             | A coverage: addition (HD01 `021`) of health coverage (HD03 `HLT`), plan `EDIGAMI-UMP-CLASSIC` (HD04), for employee and children (HD05 `ECH`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 25   | `DTP*348` | 2300             | Coverage starts 2026-11-24.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 26   | `SE`      | Transaction set  | Transaction set trailer: the set has 24 segments, ST and SE included (SE01), and SE02 `0001` repeats ST02.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 27   | `GE`      | Functional group | Group trailer: the group has 1 transaction set (GE01), and GE02 `1` repeats GS06.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 28   | `IEA`     | Interchange      | Interchange trailer: the interchange has 1 functional group (IEA01), and IEA02 `000000001` repeats ISA13.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

<!-- END GENERATED -->

## Where to go next

- [Glossary](../x12-834-faker/concepts/glossary.md): every X12 and faker term.
- [`fixtures/x12/834/005010X220A1/SOURCES.md`](../../fixtures/x12/834/005010X220A1/SOURCES.md): every 834 fixture and what it shows.
- [The 834 faker](../../packages/x12-834-faker/README.md): how the fixtures are generated.
