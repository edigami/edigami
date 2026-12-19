import type { LoopSpec, SegmentUse } from '@edigami/x12-core';
import { describe, expect, it } from 'vitest';
import { benefitEnrollmentSpec } from './spec.ts';

type Entry = SegmentUse | LoopSpec;

/** Every entry of the spec, loops and the segments in them, with a name. */
function entries(
  content: readonly Entry[],
  where = 'top level',
): { name: string; entry: Entry }[] {
  return content.flatMap((entry) =>
    'segment' in entry
      ? [
          {
            name: `${entry.segment}${entry.qualifier ? `*${entry.qualifier.values.join('|')}` : ''} in ${where}`,
            entry,
          },
        ]
      : [
          { name: `loop ${entry.loop}`, entry },
          ...entries(entry.content, `loop ${entry.loop}`),
        ],
  );
}

describe('the 005010X220A1 spec', () => {
  it('is the 834 guide that ST03 and GS08 name', () => {
    expect(benefitEnrollmentSpec.transactionSet).toBe('834');
    expect(benefitEnrollmentSpec.implementation).toBe('005010X220A1');
  });

  // RFC 00003, decision 4: every entry rests on a companion guide row or,
  // for structure the guide doesn't show, on the pyx12 map. The other guides
  // the cross-validation plan checked are cited by page, as RFC 00002 does:
  // Indiana's by the page in its footer, not its "Page #" column, and
  // Apex's by the PDF's page, as its footers have no numbers.
  it('cites a companion guide or pyx12 for every entry, in a known form', () => {
    const forms = [
      /^HCA-4\.12 #\d+(–\d+)?$/,
      /^pyx12 \w+( [A-Z0-9]+)?$/,
      /^(WAHBE-2025|IHCP-6\.8|IEHP-2026|BCI-1\.3|APEX-1\.1) (p\.\d+|pp\.\d+–\d+)$/,
    ];
    const all = entries(benefitEnrollmentSpec.content);
    expect(all.length).toBeGreaterThan(10);
    for (const { name, entry } of all) {
      const citations = (entry.source ?? '').split('; ');
      expect(citations.join('; '), name).toMatch(/HCA-4\.12 #\d|pyx12/);
      for (const citation of citations) {
        expect(
          forms.some((form) => form.test(citation)),
          `${name}: ${citation}`,
        ).toBe(true);
      }
    }
  });

  it('has the loops it reads or recognizes, each in its place', () => {
    const loops = entries(benefitEnrollmentSpec.content)
      .map(({ name }) => name)
      .filter((name) => name.startsWith('loop '));
    expect(loops).toEqual([
      'loop 1000A',
      'loop 1000B',
      'loop 1000C',
      'loop 1100C',
      'loop 2000',
      'loop 2100A',
      'loop 2100B',
      'loop 2100C',
      'loop 2100D',
      'loop 2100E',
      'loop 2100F',
      'loop 2100G',
      'loop 2100H',
      'loop 2200',
      'loop 2300',
      'loop 2310',
      'loop 2320',
      'loop 2330',
      'loop 2700',
      'loop 2750',
    ]);
  });

  // Decision 6: the loops v1 recognizes but doesn't read hold only their
  // opener.
  it('holds only the opener of each loop it recognizes but does not read', () => {
    const unsupported = entries(benefitEnrollmentSpec.content).flatMap(
      ({ entry }) => ('loop' in entry && entry.unsupported ? [entry] : []),
    );
    expect(unsupported.map(({ loop }) => loop)).toEqual([
      '2100E',
      '2100F',
      '2100G',
      '2100H',
    ]);
    for (const { loop, content } of unsupported) {
      const [, ...rest] = content;
      expect(
        rest.every((entry) => 'loop' in entry && entry.unsupported),
        loop,
      ).toBe(true);
    }
  });

  // Decision 4's TR3 trigger: once more than `pyx12OnlyLimit` entries rest
  // on the pyx12 map alone, the map has become our main authority, and it's
  // time to buy the TR3. Every entry counts, the loops v1 recognizes but
  // doesn't read included: 18 of the 21 counted on 2026-12-15 sit in them,
  // so the limit was raised from 10 to 25 that day. The header's DTP and
  // QTY, which HCA doesn't send, made it 23 on 2026-12-17, and the limit was
  // raised to 35 that day, to leave room for the cross-validation plan's
  // segments. An entry that also cites a companion guide (HCA, WAHBE, IHCP,
  // IEHP, BCI or Apex) doesn't count. Reading 1100C on 2026-12-18, cited to BCI,
  // made it 21. IEHP joined the list the same day, so that every guide the
  // citation test accepts counts here too; no entry cited it yet. Citing
  // the header's DTP and QTY to WAHBE and BCI, also that day, made it 19.
  // Citing loop 2100A, its NM1 and its DMG to WAHBE and BCI made it 16.
  // Reading loop 2310, cited to IHCP and BCI, made it 14. Reading loops
  // 2320 and 2330, cited to IHCP and Apex but for 2330's N3, N4 and PER,
  // made it 13. Apex joined the list the same day, as IEHP had; every
  // entry citing it also cites IHCP, so the count stayed at 13. Citing loop
  // 2100D and its NM1 to Apex made it 11. Reading loop 2100D on 2026-12-19,
  // its PER cited to Apex but its N3 and N4 to pyx12 alone, made it 13.
  it('rests on pyx12 alone for at most 35 entries', () => {
    const pyx12OnlyLimit = 35;
    const pyx12Only = entries(benefitEnrollmentSpec.content)
      .filter(
        ({ entry }) =>
          !/HCA-4\.12|WAHBE-2025|IHCP-6\.8|IEHP-2026|BCI-1\.3|APEX-1\.1/.test(
            entry.source ?? '',
          ),
      )
      .map(({ name }) => name);
    expect(pyx12Only).toHaveLength(13);
    expect(
      pyx12Only.length,
      `${pyx12Only.length} spec entries cite pyx12 alone, more than ${pyx12OnlyLimit}: buy the TR3 (RFC 00003, decision 4) and cite it instead.\n${pyx12Only.join('\n')}`,
    ).toBeLessThanOrEqual(pyx12OnlyLimit);
  });
});
