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
