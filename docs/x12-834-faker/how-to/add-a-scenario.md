# Add a scenario

A [scenario](../concepts/glossary.md#scenario) is one committed fixture: a one-sentence description of what happens in the file, and the builder calls that make it. This guide adds "an enrolled employee's domestic partner joins their health coverage".

## 1. Check that it is a new case

Read [`SOURCES.md`](../../../fixtures/x12/834/005010X220A1/SOURCES.md) first. A scenario must show something the others don't: a code, a combination of codes or a member structure that no fixture has yet. The same file for another carrier isn't a new case: every scenario is already built for each carrier of its sender ([combinations](../concepts/profiles.md#carrier-neutral-scenarios-and-combinations)).

No fixture adds a domestic partner (INS02 `53`) to an employee who is already enrolled, so this one is new.

## 2. Write the scenario

Make a file in `packages/x12-834-faker/src/scenarios/`, named after the scenario id:

```ts
// "Add a domestic partner": an enrolled employee's domestic partner joins
// their health coverage, which moves from employee only to employee and
// spouse, in a changes-only file (BGN08 = 2).
//
// The partner is an addition (INS03 `021`, initial enrollment INS04 `28`)
// with INS02 `53` (domestic partner, HCA-4.12 #69), covered from the first
// of next month. The subscriber is sent too, as a change (INS03 `001`,
// INS04 `XN`), because the family's coverage level moves to `ESP`
// (HCA-4.12 #70, #190, #194).
//
// Names, SSNs, the address and birth dates are seeded defaults. Line and
// plan come from the receiver, so the scenario is carrier-neutral (G3).
import { firstOfNextMonth, plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const enrolled = plainDate(2026, 1, 1);

/** "Add a domestic partner", sent by `hcaPebb` to `ump`. */
export const addDomesticPartner: Scenario = scenario(
  {
    id: 'add-domestic-partner',
    description:
      "An enrolled employee's domestic partner joins their health coverage, which moves from employee only to employee and spouse, in a changes-only file.",
    tags: ['addition', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0009', action: '2' })
      // Change (001), notification only (XN): the employee's coverage,
      // enrolled since the start of the year, now at ESP.
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'ESP',
            start: enrolled,
          }),
      )
      // Addition (021), initial enrollment (28): the partner, from the first
      // of next month.
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          relationship: '53',
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'ESP',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
```

What to give and what to leave out:

- **Give** what the case is about: INS03–INS05 for each [member](../concepts/glossary.md#member), HD01 and HD05 for each [coverage](../concepts/glossary.md#coverage), and the dates. Pin anything else the case depends on, such as a newborn's birth date.
- **Leave out** names, SSNs, addresses and birth dates. The [seed](../concepts/glossary.md#seed) fills them with fake values in realistic shapes ([determinism](../concepts/determinism.md)).
- **Leave out** the line of business and plan, so the scenario is carrier-neutral. Pin them only when the case needs a particular one.
- **Give** a fixed `asOf`. Write other dates relative to it with `firstOfNextMonth`, `endOfMonth` and the other helpers in `dates.ts`, never from the clock.
- **Cite** the guide rows the codes come from in the header comment, as `HCA-4.12 #N`.

The builder runs every [business rule](../concepts/glossary.md#business-rule) when it builds. If the scenario breaks one, `pnpm test` fails with the rule's id, its citation and what is wrong.

## 3. Register it

Import it in `src/scenarios/index.ts` and add it to the end of `scenarios`. Only registered scenarios are written to `fixtures/` and tested.

## 4. Write the fixture and check it

```sh
pnpm fixtures
pnpm fixtures:check fixtures/x12/834/005010X220A1/valid/add-domestic-partner.x12
pnpm test
```

`pnpm fixtures` writes the `.x12` file, its `.truth.json` [sidecar](../concepts/glossary.md#sidecar) and a new row in `SOURCES.md`. `pnpm fixtures:check` runs pyx12 on the file ([correctness levels](../concepts/correctness-levels.md)). `pnpm test` builds the scenario with many seeds and for every carrier, and checks that every SSN, name and ID is fake.

Read the `.x12` file against the guide before you commit it, and commit it with the scenario.

## If the test asks for a combination

`combinations.test.ts` fails if the scenario, built for another carrier, differs in more than the carrier's IDs, line and plan. That difference is a case of its own: add a scenario for that carrier, with `combinationOf` naming this one.

The example above is `packages/x12-834-faker/src/examples/add-domestic-partner.ts`. A test builds it and checks its output, and another checks that this page shows the file as it is.
