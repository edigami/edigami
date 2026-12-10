# Support a newer guide

Every [citation](../concepts/glossary.md#citation) names a guide edition: `HCA-4.12 #70` is row 70 of HCA's v4.12 guide. When a sender publishes a new edition, the citations must be checked against it, because rows move and rules change. This guide uses HCA's v4.12 as the edition being replaced.

## 1. Add the guide

1. Put the file in `docs/external-sources/`. `.pdf` and `.xlsx` files there are gitignored, because the guides aren't ours to publish and some contain real tax IDs; add a pattern to `.gitignore` for any other format. Never commit the guide, or text copied from it.
2. Add a row for it to [`834-guide-comparison.md`](../../external-sources/834-guide-comparison.md).

## 2. List what cites the old edition

This lists every profile value, line of business, plan and business rule that cites a guide:

```ts
// Every citation of one guide: what to re-check when a newer edition of the
// guide comes out. Lists sender and receiver profile values, lines of
// business, plans and business rules whose source starts with `prefix`.
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { receivers } from '../profiles/index.ts';
import type { CitedValues, SenderProfile } from '../profiles/profile.ts';
import { rules } from '../rules.ts';

/** One citation: where it is and what it says. */
export interface Citation {
  /** For example `hcaPebb.senderId`, `ump.plans[0]` or `rule audit-uses-030-xn`. */
  readonly where: string;
  readonly source: string;
}

const senders: readonly SenderProfile[] = [hcaPebb];

function valuesOf(profile: string, values: Partial<CitedValues>): Citation[] {
  return Object.entries(values).map(([key, cited]) => ({
    where: `${profile}.${key}`,
    source: cited.source,
  }));
}

/** Every citation whose source starts with `prefix`, such as `HCA-4.12`. */
export function citations(prefix: string): Citation[] {
  const all: Citation[] = [
    ...senders.flatMap((s) => valuesOf(s.name, s.values)),
    ...receivers.flatMap((r) => [
      { where: `${r.name}.lines`, source: r.lines.source },
      ...r.plans.map((p, i) => ({
        where: `${r.name}.plans[${i}]`,
        source: p.source,
      })),
      ...valuesOf(r.name, r.values),
    ]),
    ...rules.map((r) => ({ where: `rule ${r.id}`, source: r.source })),
  ];
  return all.filter((c) => c.source.startsWith(prefix));
}
```

Run `citations('HCA-4.12')` from a test or a scratch script. Each result names where the citation is, such as `hcaPebb.senderId`, `ump.plans[0]` or `rule audit-uses-030-xn`.

## 3. Re-check each citation

For each result, find the row in the new edition:

- **Same meaning:** change the citation to the new edition and row, such as `HCA-4.13 #72`.
- **Changed:** change the value or the rule's check too, and its tests.
- **Gone:** remove the value, so the lower layer's value applies ([the layers](../concepts/profiles.md#the-layers)), or remove the rule.

Then change the sender profile's `authority` and the header comments that name the edition. Check the guide's contradictions again: the ones listed in [correctness levels](../concepts/correctness-levels.md#when-the-guide-contradicts-itself) may be fixed, and new ones may appear.

## 4. Regenerate and check

```sh
pnpm fixtures
pnpm fixtures:check
pnpm test
```

`pnpm fixtures` rewrites [the rules reference](../reference/rules.md) with the new citations. If a value changed, fixtures change too: read the diff against the new edition. The hand-written [cross-check](../concepts/glossary.md#cross-check) files were written from the old edition, so update them by hand where the new one differs, never from the faker's output.

The example above is `packages/x12-834-faker/src/examples/citations.ts`. A test checks that it finds the profile values and rules that cite v4.12, and nothing for an edition no one cites.
