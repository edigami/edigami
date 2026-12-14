# @edigami/x12-834-faker

Generates synthetic [834](../../docs/x12-834-faker/concepts/glossary.md#834) files (benefit enrollment) for edigami's test fixtures. Every name, ID and street in its output is fake, and the same input always gives the same bytes.

The package is internal. It is private, never published, and runs only on Node.js: version 22.18 or later, because `pnpm fixtures` and `pnpm fixtures:seeds` run its TypeScript source directly and need Node to strip the types without a flag. The published `@edigami` packages still run on Node.js 20+ ([tech stack](../../docs/architecture/tech-stack.md)). It imports no other `@edigami` package: the fixtures test the parsers, so they must not share code with them ([RFC 00002](../../docs/rfc/00002-x12-834-faker.md), decision 2).

## Commands

Run from the repo root:

- `pnpm fixtures` writes every fixture under `fixtures/`, with its sidecar files and `SOURCES.md`, the generated docs in `docs/x12-834-faker/reference/` and the annotated sample in the [834 primer](../../docs/x12/834-primer.md). CI runs it and fails if anything changes, so commit what it writes.
- `pnpm fixtures:check` checks every fixture with pyx12. [scripts/fixtures-check](../../scripts/fixtures-check/README.md) explains the Python setup.
- `pnpm fixtures:seeds <folder>` writes every scenario built with many seeds into a scratch folder, for `pnpm fixtures:check <folder>`. Never point it at `fixtures/`.

## Quick start

A [scenario](../../docs/x12-834-faker/concepts/glossary.md#scenario) describes a file in plain terms. The builder fills in the rest from the [profiles](../../docs/x12-834-faker/concepts/profiles.md) and the [seed](../../docs/x12-834-faker/concepts/determinism.md):

```ts
import {
  defaultDelimiters,
  deltaCare,
  firstOfNextMonth,
  hcaPebb,
  linePerSegment,
  plainDate,
  render834,
  serialize,
  Transaction834Builder,
} from '@edigami/x12-834-faker';

// The file's date. Every date in the file comes from it, never the clock.
const asOf = plainDate(2027, 3, 15);

// HCA (sender) enrolls one employee with DeltaCare (receiver). The seed picks
// what the scenario leaves out: the name, SSN, address and birth date.
const model = new Transaction834Builder(
  { sender: hcaPebb, receiver: deltaCare },
  { seed: 7 },
)
  .file({ asOf, time: '1200', reference: 'EDIGAMI-EXAMPLE', action: '2' })
  .addSubscriber(
    // INS03 `021` addition, INS04 `28` initial enrollment, INS05 `A` active.
    { maintenanceType: '021', maintenanceReason: '28', benefitStatus: 'A' },
    // Employee-only dental coverage from the first of next month. The plan
    // comes from the receiver profile.
    (m) =>
      m.addCoverage({
        maintenanceType: '021',
        coverageLevel: 'EMP',
        start: firstOfNextMonth(asOf),
      }),
  )
  .build();

/** The 834 file as text: one segment per line. */
export const x12: string = serialize(
  render834(model),
  defaultDelimiters,
  linePerSegment,
);
```

`x12` is:

```text
ISA*00*          *00*          *ZZ*EDIGAMI-HCA    *ZZ*EDIGAMI-DELTA  *270315*1200*^*00501*000000001*0*T*:~
GS*BE*EDIGAMI-HCA*EDIGAMI-DELTA*20270315*1200*1*X*005010X220A1~
ST*834*0001*005010X220A1~
BGN*00*EDIGAMI-EXAMPLE*20270315*1200****2~
REF*38*EDIGAMI-DELTA-POLICY~
N1*P5*EDIGAMI TEST SPONSOR*FI*EDIGAMI-HCA~
N1*IN*EDIGAMI TEST PAYER*FI*EDIGAMI-DELTA~
INS*Y*18*021*28*A***AC~
REF*0F*995116889~
REF*1L*EDIGAMI-GROUP-1~
NM1*IL*1*TESTPINE-SPRUCE*TESTJULIETT****34*995116889~
N3*4721 TESTHEMLOCK DR~
N4*KENNEWICK*WA*99336~
DMG*D8*19750924*F~
HD*021**DEN*EDIGAMI-DELTACARE*EMP~
DTP*348*D8*20270401~
SE*15*0001~
GE*1*1~
IEA*1*000000001~
```

The example is `src/examples/quick-start.ts`, and a test fails if this README and that file, or its output, drift apart.

A fixture that gets committed is a registered scenario, not a builder call like this one: see `src/scenarios/` and [add a scenario](../../docs/x12-834-faker/how-to/add-a-scenario.md). Building files at test time is only for large files and many-seed tests ([RFC 00002](../../docs/rfc/00002-x12-834-faker.md), decision 11).

## Docs

Concepts:

- [Glossary](../../docs/x12-834-faker/concepts/glossary.md): X12 and faker terms
- [Correctness levels](../../docs/x12-834-faker/concepts/correctness-levels.md): what "valid" means, and what checks each part
- [Profiles](../../docs/x12-834-faker/concepts/profiles.md): where values come from when a scenario doesn't give them
- [Determinism](../../docs/x12-834-faker/concepts/determinism.md): seeds, dates, and why a fixture changes

How-to guides, each with an example in `src/examples/` that runs as a test:

- [Add a scenario](../../docs/x12-834-faker/how-to/add-a-scenario.md): a new committed fixture
- [Add a receiver profile](../../docs/x12-834-faker/how-to/add-a-receiver-profile.md): a new carrier for a sender
- [Add a business rule](../../docs/x12-834-faker/how-to/add-a-business-rule.md): a new Level 3 check, with its citation
- [Support a newer guide](../../docs/x12-834-faker/how-to/support-a-newer-guide.md): re-check citations against a new edition
- [Make an invalid fixture](../../docs/x12-834-faker/how-to/make-an-invalid-fixture.md): a valid file with one thing broken

Reference, generated by `pnpm fixtures`:

- [Business rules](../../docs/x12-834-faker/reference/rules.md): every Level 3 rule and its citation
- [Profiles](../../docs/x12-834-faker/reference/profiles.md): every value of the base, sender and carrier profiles, with its element and source, and each carrier's plans
- [Scenario catalog](../../fixtures/x12/834/005010X220A1/SOURCES.md): every scenario's fixture, with its description, tags, profiles and seed
- [834 primer](../../docs/x12/834-primer.md): how to read an 834, with a fixture explained line by line. Only the sample is generated

How it is built:

- [Architecture](../../docs/x12-834-faker/architecture.md): modules, the pipeline and the decisions behind them
- [RFC 00002](../../docs/rfc/00002-x12-834-faker.md): the requirements
- [fixtures/README.md](../../fixtures/README.md): the rules every committed fixture follows
