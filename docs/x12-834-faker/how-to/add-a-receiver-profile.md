# Add a receiver profile

A [receiver profile](../concepts/glossary.md#receiver-profile) is one carrier that a sender sends files to: its IDs, the lines of business it offers and its plans. This guide adds Davis Vision, a vision carrier that receives HCA's PEBB files. Read [profiles](../concepts/profiles.md) first.

## 1. Find the values in the guide

Every value cites the sender's [companion guide](../concepts/glossary.md#companion-guide). For HCA that is the v4.12 spreadsheet in `docs/external-sources/`: the carrier's IDs are at rows #11 (ISA08), #23 (GS03) and #64 (1000B N104), and its plans and lines are in the PEBB Codes Description sheet.

Never copy a real ID. The guide gives each carrier's federal tax ID; use an `EDIGAMI-` placeholder and mark the citation `(placeholder)` ([RFC 00002](../../rfc/00002-x12-834-faker.md), decision 14). Plan codes are placeholders too.

## 2. Write the profile

Make a file in `packages/x12-834-faker/src/profiles/`:

```ts
// `davisVision`: Davis Vision, a vision carrier receiving `hcaPebb`
// enrollment. Each value cites the HCA PEBB/SEBB 834 companion guide v4.12:
// `HCA-4.12 #N` is row N of its SORT column, `HCA-4.12 PEBB codes` its PEBB
// Codes Description sheet.
//
// The carrier's real tax ID never appears here: Davis Vision is
// `EDIGAMI-DAVIS` (RFC 00002, decision 14). The plan code is a placeholder
// too; the guide's HD04 code for Davis Vision is `T1P`.
import type { ReceiverProfile } from '../profiles/profile.ts';

/** Davis Vision's federal tax ID, replaced with a placeholder. */
const davisId = 'EDIGAMI-DAVIS';

/** Davis Vision, receiving from `hcaPebb`. Vision only. */
export const davisVision: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'davisVision',
  sender: 'hcaPebb',
  lines: { value: ['VIS'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-DAVIS',
      line: 'VIS',
      name: 'Davis Vision',
      source: 'HCA-4.12 PEBB codes: T1P (placeholder)',
    },
  ],
  values: {
    receiverId: { value: davisId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: davisId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: davisId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
```

- `sender` must be the sender profile's name. `ReceiverProfile<'hcaPebb'>` makes TypeScript refuse it with any other sender, and `resolveProfile()` refuses it at run time too.
- Set only the values that differ from the sender and the base profile. Anything left out comes from the layers below ([the layers](../concepts/profiles.md#the-layers)).
- List every line of business in `lines` and every plan in `plans`. A coverage that leaves out its line and plan gets the carrier's line, if it offers only one, and the first plan under it.
- Mark a plan `medicare: true` if it is for Medicare members only, such as a Medicare Supplement or Medicare Advantage plan. The builder refuses it for a member with no INS06.
- If the carrier gets a master policy number (`REF*38`), set `masterPolicyNumber`. Give `{ changes, fullFile }` instead of one string if the guide gives one number per kind of file (BGN08), as it does for UnitedHealthcare.

When you copy the file into `profiles/`, the import becomes `./profile.ts`.

## 3. Register it

Import it in `src/profiles/index.ts`, add it to `receivers`, and export it from `src/index.ts`. Every registered scenario of its sender is now built for this carrier too.

## 4. Check it

```sh
pnpm test
pnpm fixtures
```

`combinations.test.ts` builds every scenario of the sender for the new carrier. If a build differs in more than the carrier's IDs, line and plan, the test asks for a scenario for that combination ([add a scenario](add-a-scenario.md#if-the-test-asks-for-a-combination)). If the carrier sets a constant, such as `masterPolicyNumber` (`REF*38`), the test asks for exactly one combination that shows it ([carrier constants](../concepts/profiles.md#carrier-neutral-scenarios-and-combinations)). A scenario that pins a line or plan the carrier doesn't offer is skipped for it, and so is one whose members have no Medicare when the carrier's plan is for Medicare members only.

Then name the new carrier where the docs list the receivers: [the layers](../concepts/profiles.md#the-layers) and the module table in [architecture](../architecture.md#modules).

The example above is `packages/x12-834-faker/src/examples/davis-vision.ts`. A test resolves it, builds a registered scenario with it and checks that its IDs are placeholders.
