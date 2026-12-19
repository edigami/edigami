import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { scenarioFixture } from './fixtures.ts';
import {
  annotate,
  primerFixture,
  primerPath,
  primerSample,
  primerScenario,
  sampleBegin,
  sampleEnd,
  segmentsOf,
  table,
} from './primer.ts';
import { addSubscriberSignatureDate } from './scenarios/add-subscriber-signature-date.ts';
import { apexAddSubscriber } from './scenarios/apex-add-subscriber.ts';
import { bciAddSubscriber } from './scenarios/bci-add-subscriber.ts';
import { changeDependentDisability } from './scenarios/change-dependent-disability.ts';
import { changeSubscriberCobra } from './scenarios/change-subscriber-cobra.ts';
import { changeSubscriberRetire } from './scenarios/change-subscriber-retire.ts';
import { changeSubscriberRetirePartD } from './scenarios/change-subscriber-retire-part-d.ts';
import { ihcpAddSubscriber } from './scenarios/ihcp-add-subscriber.ts';
import { scenarios } from './scenarios/index.ts';
import { wahbeAddSubscriber } from './scenarios/wahbe-add-subscriber.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const committed = await readFile(`${repoRoot}${primerPath}`, 'utf8');
const sample = scenarioFixture(primerScenario).content;

describe('the 834 primer', () => {
  // The drift check in CI covers the primer too; this test catches it in
  // `pnpm test`.
  it('has the generated block as `pnpm fixtures` writes it', () => {
    expect(primerFixture(committed).content).toBe(committed);
  });

  it('samples a registered scenario, so pyx12 validates the same file', async () => {
    expect(scenarios).toContain(primerScenario);
    await expect(
      access(`${repoRoot}${scenarioFixture(primerScenario).path}`),
    ).resolves.toBeUndefined();
  });

  it('shows the fixture byte for byte, and explains every segment once', () => {
    const block = primerSample();
    expect(block).toContain(`\`\`\`text\n${sample.trimEnd()}\n\`\`\``);
    const rows = block.split('\n').filter((l) => /^\| \d+ /.test(l));
    expect(rows).toHaveLength(segmentsOf(sample).length);
  });

  it('keeps everything outside the markers', () => {
    const doc = `# Before\n\n${sampleBegin}\nold\n${sampleEnd}\n\nAfter\n`;
    const out = primerFixture(doc).content;
    expect(out.startsWith(`# Before\n\n${sampleBegin}\n`)).toBe(true);
    expect(out.endsWith(`\n${sampleEnd}\n\nAfter\n`)).toBe(true);
    expect(out).not.toContain('\nold\n');
    expect(primerFixture(out).content).toBe(out);
  });

  it.each([
    ['no markers', '# Primer\n'],
    ['no end marker', `${sampleBegin}\n`],
    ['the end marker first', `${sampleEnd}\n${sampleBegin}\n`],
    [
      'a second block',
      `${sampleBegin}\n${sampleEnd}\n${sampleBegin}\n${sampleEnd}\n`,
    ],
  ])('refuses a primer with %s', (_, doc) => {
    expect(() => primerFixture(doc)).toThrow(/markers exactly once/);
  });
});

describe('annotate', () => {
  const rows = annotate(sample);

  it('names each segment by its loop', () => {
    expect(rows.map((r) => `${r.name} ${r.loop}`)).toEqual([
      'ISA Interchange',
      'GS Functional group',
      'ST Transaction set',
      'BGN Header',
      'REF*38 Header',
      'N1*P5 1000A',
      'N1*IN 1000B',
      'INS 2000',
      'REF*0F 2000',
      'REF*1L 2000',
      'NM1*IL 2100A',
      'N3 2100A',
      'N4 2100A',
      'DMG 2100A',
      'HD 2300',
      'DTP*348 2300',
      'INS 2000',
      'REF*0F 2000',
      'REF*1L 2000',
      'NM1*IL 2100A',
      'N3 2100A',
      'N4 2100A',
      'DMG 2100A',
      'HD 2300',
      'DTP*348 2300',
      'SE Transaction set',
      'GE Functional group',
      'IEA Interchange',
    ]);
  });

  it('reads the codes from the segments', () => {
    const meaning = (line: number): string =>
      rows.find((r) => r.line === line)?.meaning ?? '';
    expect(meaning(4)).toContain('BGN08 `2` makes it a changes-only file');
    expect(meaning(5)).toBe('Master policy number: `EDIGAMI-UMP-POLICY`.');
    expect(meaning(8)).toContain(
      'the subscriber (INS01 `Y`), self (INS02 `18`)',
    );
    expect(meaning(17)).toContain("the subscriber's child (INS02 `19`)");
    expect(meaning(17)).toContain('addition (INS03 `021`)');
    expect(meaning(17)).toContain('birth (INS04 `02`)');
    expect(meaning(20)).toContain('NM108–109 are left out');
    expect(meaning(24)).toContain('employee and children (HD05 `ECH`)');
    expect(meaning(25)).toBe('Coverage starts 2026-11-24.');
    expect(meaning(26)).toContain('the set has 24 segments');
  });

  it('reads a mailing address as loop 2100C', () => {
    const mailing = scenarios.find(
      (s) => s.id === 'change-subscriber-mailing-address',
    );
    if (mailing === undefined) throw new Error('no mailing address scenario');
    const named = annotate(scenarioFixture(mailing).content);
    const at = named.findIndex((r) => r.name === 'NM1*31');
    expect(named.slice(at, at + 3).map((r) => `${r.name} ${r.loop}`)).toEqual([
      'NM1*31 2100C',
      'N3 2100C',
      'N4 2100C',
    ]);
    expect(named[at]?.meaning).toContain(
      'the postal mailing address (NM101 `31`)',
    );
  });

  it("reads NM1*36 and its PER*EP as loop 2100D, the member's employer", () => {
    const apex = scenarios.find((s) => s.id === 'apex-add-subscriber');
    if (apex === undefined) throw new Error('no apex scenario');
    const named = annotate(scenarioFixture(apex).content);
    const at = named.findIndex((r) => r.name === 'NM1*36');
    expect(named.slice(at, at + 2).map((r) => `${r.name} ${r.loop}`)).toEqual([
      'NM1*36 2100D',
      'PER 2100D',
    ]);
    expect(named[at]?.meaning).toBe(
      "The member's employer (NM101 `36`): `EDIGAMI TEST SPONSOR` (NM103), an organization (NM102 `2`).",
    );
    expect(named[at + 1]?.meaning).toContain(
      "How to reach the member's employer, the employer contact (PER01 `EP`): telephone `3145550163`",
    );
  });

  it('reads INS02 53 and 10 as a domestic partner and a foster child', () => {
    const family = scenarios.find(
      (s) => s.id === 'add-subscriber-with-partner-and-foster-child',
    );
    if (family === undefined) throw new Error('no partner scenario');
    const dependents = annotate(scenarioFixture(family).content)
      .filter((r) => r.name === 'INS' && r.meaning.includes('a dependent'))
      .map((r) => r.meaning);
    expect(dependents).toHaveLength(2);
    expect(dependents[0]).toContain("the subscriber's domestic partner");
    expect(dependents[1]).toContain("the subscriber's foster child");
  });

  it('reads INS04 01 as a divorce', () => {
    const divorce = scenarios.find((s) => s.id === 'terminate-spouse-divorce');
    if (divorce === undefined) throw new Error('no divorce scenario');
    const spouse = annotate(scenarioFixture(divorce).content).filter(
      (r) => r.name === 'INS' && r.meaning.includes('divorce'),
    );
    expect(spouse).toHaveLength(1);
    expect(spouse[0]?.meaning).toContain("the subscriber's spouse");
  });

  it('reads INS12 as the date of death', () => {
    const death = scenarios.find((s) => s.id === 'terminate-spouse-death');
    if (death === undefined) throw new Error('no death scenario');
    const spouse = annotate(scenarioFixture(death).content).filter(
      (r) => r.name === 'INS' && r.meaning.includes('died'),
    );
    expect(spouse).toHaveLength(1);
    expect(spouse[0]?.meaning).toContain("the subscriber's spouse");
    expect(spouse[0]?.meaning).toContain('such as a death');
    expect(spouse[0]?.meaning).toContain(
      'The member died on 2026-12-03 (INS12 `20261203`, a `D8` date per INS11 `D8`).',
    );
  });

  it('reads INS10 and loop 2200 as a disability', () => {
    const rows = annotate(scenarioFixture(changeDependentDisability).content);
    const child = rows.find(
      (r) => r.name === 'INS' && r.meaning.includes('disabled'),
    );
    expect(child?.meaning).toContain("the subscriber's child");
    expect(child?.meaning).toContain('for the reason disability (INS04 `21`)');
    expect(child?.meaning).toContain(', disabled (INS10 `Y`).');
    const dsb = rows.findIndex((r) => r.name === 'DSB');
    expect(rows[dsb]).toMatchObject({
      loop: '2200',
      meaning:
        'A disability: permanent (DSB01 `3`). The DTP*360 and DTP*361 after it are when it begins and ends.',
    });
    expect(rows[dsb + 1]).toMatchObject({
      name: 'DTP*360',
      loop: '2200',
      meaning: 'Disability begins 2018-03-01.',
    });
  });

  it('reads INS04 09 as COBRA', () => {
    const rows = annotate(scenarioFixture(changeSubscriberCobra).content);
    const ins = rows.find((r) => r.name === 'INS');
    expect(ins?.meaning).toContain('for the reason COBRA (INS04 `09`)');
    expect(rows.find((r) => r.name === 'REF*1L')).toBeDefined();
  });

  it('reads a Medicare retiree: INS04 04, INS06, REF*F6, DTP*286 and DTP*338', () => {
    const rows = annotate(scenarioFixture(changeSubscriberRetire).content);
    const ins = rows.find((r) => r.name === 'INS');
    expect(ins?.meaning).toContain('for the reason retirement (INS04 `04`)');
    expect(ins?.meaning).toContain('with Medicare Parts A and B (INS06 `C`)');
    expect(rows.find((r) => r.name === 'REF*F6')?.meaning).toBe(
      'Medicare claim number: `900150015A`.',
    );
    expect(rows.find((r) => r.name === 'DTP*286')).toMatchObject({
      loop: '2000',
      meaning: 'Retires on 2026-12-31.',
    });
    expect(rows.find((r) => r.name === 'DTP*338')).toMatchObject({
      loop: '2000',
      meaning: 'Medicare Part A/B starts 2026-11-01.',
    });
  });

  it('reads loop 2700 as Medicare Part D', () => {
    const rows = annotate(scenarioFixture(changeSubscriberRetirePartD).content);
    const ls = rows.findIndex((r) => r.name === 'LS');
    expect(
      rows.slice(ls, ls + 8).map((r) => `${r.name} ${r.loop}: ${r.meaning}`),
    ).toEqual([
      'LS 2700: Additional reporting categories begin: Medicare Part D (LS01 `2700`). Each LX after it is one category, and LE closes the loop.',
      'LX 2710: Reporting category `1` (LX01): the Medicare Part D indicator.',
      'N1*75 2750: The reporting category: the Medicare Part D indicator (N102 `MCARE PRTD IND`), for a participant (N101 `75`).',
      'REF*ZZ 2750: The category’s value: the member has Medicare Part D (REF02 `Y`).',
      'LX 2710: Reporting category `2` (LX01): the Medicare Part D date.',
      'N1*75 2750: The reporting category: the Medicare Part D date (N102 `MCARE PRTD DT`), for a participant (N101 `75`).',
      'DTP*007 2750: Medicare Part D takes effect 2027-01-01.',
      'LE 2700: Additional reporting categories end: LE01 `2700` closes the LS loop.',
    ]);
  });

  it('reads PER as the ways to reach the member', () => {
    const rows = annotate(scenarioFixture(wahbeAddSubscriber).content);
    const per = rows.find((r) => r.name === 'PER');
    expect(per?.loop).toBe('2100A');
    expect(per?.meaning).toContain('the insured party (PER01 `IP`)');
    expect(per?.meaning).toContain(
      'alternate telephone `2065550187` (PER05 `AP`, PER06)',
    );
  });

  it('reads ICM as the member income', () => {
    const rows = annotate(scenarioFixture(ihcpAddSubscriber).content);
    const icm = rows.find((r) => r.name === 'ICM');
    expect(icm?.loop).toBe('2100A');
    expect(icm?.meaning).toBe(
      "The member's income: $`1850` (ICM02), monthly (ICM01 `4`).",
    );
  });

  it('reads AMT as an amount on the member policy', () => {
    const rows = annotate(scenarioFixture(ihcpAddSubscriber).content);
    const amt = rows.find((r) => r.name === 'AMT');
    expect(amt?.loop).toBe('2100A');
    expect(amt?.meaning).toBe(
      "An amount on the member's policy: the monthly POWER account contribution (AMT01 `D2`), $`20` (AMT02).",
    );
  });

  it('reads HLH as the member health information', () => {
    const rows = annotate(scenarioFixture(wahbeAddSubscriber).content);
    const hlh = rows.find((r) => r.name === 'HLH');
    expect(hlh?.loop).toBe('2100A');
    expect(hlh?.meaning).toBe(
      "The member's health information: no tobacco use (HLH01 `N`).",
    );
  });

  it('reads LUI as a language of the member', () => {
    const rows = annotate(scenarioFixture(wahbeAddSubscriber).content);
    const lui = rows.filter((r) => r.name === 'LUI');
    expect(lui.map((r) => r.loop)).toEqual(['2100A', '2100A']);
    expect(lui.map((r) => r.meaning)).toEqual([
      "A language of the member's: English (LUI02 `eng`), for writing (LUI04 `6`).",
      "A language of the member's: Spanish (LUI02 `spa`), for speaking (LUI04 `7`).",
    ]);
  });

  it('reads AMT in loop 2300 as an amount on the coverage', () => {
    const rows = annotate(scenarioFixture(ihcpAddSubscriber).content);
    const amts = rows.filter((r) => r.name === 'AMT' && r.loop === '2300');
    expect(amts.map((r) => r.meaning)).toEqual([
      "An amount on the coverage: the member's income (AMT01 `FK`), $`1850` (AMT02).",
      "An amount on the coverage: the member's POWER account contribution (AMT01 `P3`), $`20` (AMT02).",
    ]);
  });

  it('reads N1*BO as a broker in loop 1000C', () => {
    const rows = annotate(scenarioFixture(wahbeAddSubscriber).content);
    const brokers = rows.filter((r) => r.name === 'N1*BO');
    expect(brokers.map((r) => `${r.loop}: ${r.meaning}`)).toEqual([
      '1000C: Broker: `EDIGAMI TEST BROKERAGE` (N102), with ID `EDIGAMI-BROKER-AGENCY` (N104), a federal taxpayer ID (N103 `FI`). A real file has a real ID here; fixtures use placeholders.',
      '1000C: Broker: `TESTMAPLE TESTBROKER` (N102), with ID `EDIGAMI-BROKER-LICENSE` (N104), a code assigned by the receiving organization (N103 `94`). A real file has a real ID here; fixtures use placeholders.',
    ]);
  });

  it('reads ACT as the broker account in loop 1100C', () => {
    const rows = annotate(scenarioFixture(bciAddSubscriber).content);
    const act = rows.filter((r) => r.name === 'ACT');
    expect(act.map((r) => `${r.loop}: ${r.meaning}`)).toEqual([
      "1100C: The broker's account: `EDIGAMI-BROKER-ACCOUNT-1` (ACT01), and a second, `EDIGAMI-BROKER-ACCOUNT-2` (ACT06). A real file has a real account number here; fixtures use placeholders.",
    ]);
  });

  it('reads LX and NM1*P3 after a coverage as loop 2310', () => {
    const rows = annotate(scenarioFixture(ihcpAddSubscriber).content);
    const provider = rows.filter((r) => r.loop === '2310');
    expect(provider.map((r) => `${r.name}: ${r.meaning}`)).toEqual([
      "LX: The coverage's provider `1` (LX01). The NM1*P3 after it names them.",
      "NM1*P3: The member's primary care provider (NM101 `P3`): `EDIGAMI TEST CLINIC` (NM103), an organization (NM102 `2`), with ID `EDIGAMI-PMP-NPI` (NM109), a National Provider Identifier (NM108 `XX`); whether they are a patient is unknown (NM110 `72`). A real file has a real ID here; fixtures use placeholders.",
    ]);
  });

  it('reads COB and its DTPs as loop 2320, and the NM1 after them as loop 2330', () => {
    const rows = annotate(scenarioFixture(apexAddSubscriber).content);
    const other = rows.filter((r) => r.loop === '2320' || r.loop === '2330');
    expect(other.map((r) => `${r.loop} ${r.name}: ${r.meaning}`)).toEqual([
      '2320 COB: Other insurance the member has: it is the secondary payer (COB01 `S`), with policy number `EDIGAMI-OTHER-POLICY` (COB02); benefits are coordinated (COB03 `1`). A real file has a real policy number here; fixtures use placeholders.',
      '2320 DTP*344: The other insurance began 2025-01-01.',
      '2330 NM1*IN: Who provides the other insurance: the insurer (NM101 `IN`) `EDIGAMI TEST OTHER INSURER` (NM103), an organization (NM102 `2`).',
    ]);
  });

  it('reads DTP*300 as the signature date', () => {
    const rows = annotate(scenarioFixture(addSubscriberSignatureDate).content);
    const dtp = rows.find((r) => r.name === 'DTP*300');
    expect(dtp?.meaning).toContain('Signed on');
  });

  it('refuses a code it has no words for', () => {
    const changed = sample.replace('INS*N*19*', 'INS*N*99*');
    expect(() => annotate(changed)).toThrow(
      "primer.ts has no words for INS02 '99' at line 17 (INS): add them",
    );
  });

  it('refuses a segment it has no words for', () => {
    const changed = sample.replace('N3*', 'EC*01~\nN3*');
    expect(() => annotate(changed)).toThrow(
      'primer.ts has no words for segment EC at line 12 (EC): add them',
    );
  });

  it('refuses trailers that disagree with their headers', () => {
    expect(() => annotate(sample.replace('SE*24*', 'SE*23*'))).toThrow(
      'SE doesn’t close its ST',
    );
    expect(() => annotate(sample.replace('GE*1*1~', 'GE*1*2~'))).toThrow(
      'GE doesn’t close its GS',
    );
    expect(() =>
      annotate(sample.replace('IEA*1*000000001', 'IEA*2*000000001')),
    ).toThrow('IEA doesn’t close its ISA');
  });
});

describe('table', () => {
  it('pads every column to its widest cell', () => {
    expect(table(['A', 'Long head'], [['wide cell', 'x']])).toEqual([
      '| A         | Long head |',
      '| --------- | --------- |',
      '| wide cell | x         |',
    ]);
  });
});
