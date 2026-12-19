// The annotated sample in `docs/x12/834-primer.md` (RFC 00002, decision 13).
//
// The primer is written by hand, except for one block between two markers.
// `pnpm fixtures` rewrites that block from a registered scenario's fixture:
// first the file itself, then a table that says what each segment means.
// The meanings are read from the segments' values, so the table changes when
// the scenario changes. A segment or code this file has no words for fails
// `pnpm fixtures`, so nothing goes into the primer unexplained. The sample is
// never copied from an implementation guide.
import type { Fixture } from './fixture.ts';
import { scenarioFixture } from './fixtures.ts';
import type { Scenario } from './scenario.ts';
import { addDependentToSubscriber } from './scenarios/add-dependent-to-subscriber.ts';

/** Where the primer is, relative to the repo root. */
export const primerPath = 'docs/x12/834-primer.md';

/** The scenario whose fixture is the primer's sample. */
export const primerScenario: Scenario = addDependentToSubscriber;

/** The line before the generated block. */
export const sampleBegin =
  '<!-- BEGIN GENERATED: `pnpm fixtures` writes this block from packages/x12-834-faker/src/primer.ts. Do not edit it by hand. -->';

/** The line after the generated block. */
export const sampleEnd = '<!-- END GENERATED -->';

/** One row of the table: a segment, the loop it is in and what it says. */
export interface Annotation {
  /** The segment's line in the file, from 1. */
  readonly line: number;
  /** The segment ID, with its qualifier where that names it (`N1*P5`). */
  readonly name: string;
  /** The envelope part or loop the segment belongs to. */
  readonly loop: string;
  /** What the segment says, in Markdown. */
  readonly meaning: string;
}

type Codes = Readonly<Record<string, string>>;

const isaQualifiers: Codes = {
  '01': 'a DUNS number',
  '30': 'a federal tax ID',
  ZZ: 'an ID the two parties agreed on',
};
const usages: Codes = { P: 'production data', T: 'test data' };
const acknowledgments: Codes = {
  '0': 'no interchange acknowledgment (TA1) asked for',
  '1': 'an interchange acknowledgment (TA1) asked for',
};
const groupCodes: Codes = { BE: 'benefit enrollment and maintenance' };
const purposes: Codes = { '00': 'an original' };
const actions: Codes = {
  '2': 'a changes-only file: only what changed since the last file',
  '4': 'an audit file: every enrolled member',
};
const entities: Codes = { P5: 'Sponsor', IN: 'Payer', BO: 'Broker' };
const reportingLoops: Codes = { '2700': 'Medicare Part D' };
const reportingCategories: Codes = {
  '1': 'the Medicare Part D indicator',
  '2': 'the Medicare Part D date',
};
const categoryNames: Codes = {
  'MCARE PRTD IND': 'the Medicare Part D indicator',
  'MCARE PRTD DT': 'the Medicare Part D date',
};
const partDIndicators: Codes = {
  Y: 'the member has Medicare Part D',
  N: 'the member doesn’t have Medicare Part D',
};
const entityIdQualifiers: Codes = {
  FI: 'federal taxpayer ID',
  '94': 'code assigned by the receiving organization',
};
const relationships: Codes = {
  '18': 'self',
  '01': 'spouse',
  '19': 'child',
  '10': 'foster child',
  '53': 'domestic partner',
};
const maintenanceTypes: Codes = {
  '001': 'change',
  '021': 'addition',
  '024': 'cancellation or termination',
  '025': 'reinstatement',
  '030': 'audit',
};
const maintenanceReasons: Codes = {
  '01': 'divorce',
  '02': 'birth',
  '03': 'involuntary termination, such as a death',
  '04': 'retirement',
  '09': 'COBRA',
  '14': 'voluntary withdrawal',
  '21': 'disability',
  '28': 'initial enrollment',
  EC: 'member benefit selection',
  XN: 'notification only',
};
const benefitStatuses: Codes = { A: 'active' };
const medicarePlans: Codes = {
  A: 'Medicare Part A',
  B: 'Medicare Part B',
  C: 'Medicare Parts A and B',
};
const employmentStatuses: Codes = { AC: 'active', FT: 'full-time' };
const references: Codes = {
  '0F': 'Subscriber number',
  '1L': 'Group or policy number',
  '38': 'Master policy number',
  F6: 'Medicare claim number',
};
const nameEntities: Codes = {
  IL: 'insured or subscriber',
  '74': 'corrected insured',
  '70': 'prior incorrect insured',
  '31': 'postal mailing address',
  '36': 'employer',
  P3: 'primary care provider',
};
const contactFunctions: Codes = {
  IP: 'insured party',
  EP: 'employer contact',
};
const communicationTypes: Codes = {
  TE: 'telephone',
  AP: 'alternate telephone',
  EM: 'email',
};
const incomeFrequencies: Codes = { '4': 'monthly' };
const memberAmounts: Codes = {
  D2: 'the monthly POWER account contribution',
  B9: 'the outstanding debt',
};
const healthCodes: Codes = { T: 'tobacco use', N: 'no tobacco use' };
const languageCodes: Codes = { eng: 'English', spa: 'Spanish' };
const languageUses: Codes = { '6': 'writing', '7': 'speaking' };
const coverageAmounts: Codes = {
  FK: "the member's income",
  P3: "the member's POWER account contribution",
};
const memberIdQualifiers: Codes = { '34': 'Social Security number' };
const providerTypes: Codes = { '1': 'a person', '2': 'an organization' };
const providerIdQualifiers: Codes = {
  XX: 'National Provider Identifier',
  '34': 'Social Security number',
  FI: 'federal taxpayer ID',
  SV: 'service provider number',
};
const patientRelationships: Codes = {
  '25': 'an established patient',
  '26': 'not yet a patient',
  '72': 'whether they are a patient is unknown',
};
const payerSequences: Codes = {
  P: 'the primary payer',
  S: 'the secondary payer',
  T: 'the tertiary payer',
  U: 'a payer whose order is unknown',
};
const coordinations: Codes = {
  '1': 'benefits are coordinated',
  '5': 'whether benefits are coordinated is unknown',
  '6': 'benefits are not coordinated',
};
const otherInsurers: Codes = { '36': 'employer', GW: 'group', IN: 'insurer' };
const genders: Codes = { M: 'male', F: 'female', U: 'unknown' };
const lines: Codes = { HLT: 'health', DEN: 'dental', VIS: 'vision' };
const levels: Codes = {
  EMP: 'the employee alone',
  ESP: 'employee and spouse',
  ECH: 'employee and children',
  FAM: 'the family',
  IND: 'the individual',
};
const disabilityTypes: Codes = { '1': 'short-term', '3': 'permanent' };
const dates: Codes = {
  '286': 'Retires on',
  '338': 'Medicare Part A/B starts',
  '348': 'Coverage starts',
  '349': 'Coverage ends',
  '300': 'Signed on',
  '360': 'Disability begins',
  '361': 'Disability ends',
  '007': 'Medicare Part D takes effect',
  '344': 'The other insurance began',
  '345': 'The other insurance ended',
};

/** Inline code. */
function c(text: string): string {
  return `\`${text}\``;
}

/** Escapes text for a Markdown table cell. */
function cell(text: string): string {
  return text.replaceAll('|', '\\|');
}

/** `CCYYMMDD` as `CCYY-MM-DD`. */
function isoDate(d8: string): string {
  return `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)}`;
}

/** `HHMM` as `HH:MM`. */
function clock(hhmm: string): string {
  return `${hhmm.slice(0, 2)}:${hhmm.slice(2, 4)}`;
}

/**
 * Splits a fixture into segments, each a list of elements with the segment
 * ID first. Assumes the default delimiters: `*`, `~` and a newline or none
 * after each `~`.
 */
export function segmentsOf(content: string): string[][] {
  return content
    .split('~')
    .map((s) => s.replace(/^\r?\n/, ''))
    .filter((s) => s !== '')
    .map((s) => s.split('*'));
}

/**
 * Says what each segment of a fixture means. Throws for a segment, loop or
 * code it has no words for: add them here, then run `pnpm fixtures`.
 */
export function annotate(content: string): Annotation[] {
  const segments = segmentsOf(content);
  let loop = '';
  // Segments since ST, ST included, for SE01.
  let inSet = 0;
  let sets = 0;
  let groups = 0;
  let isaControl = '';
  let gsControl = '';
  let stControl = '';

  return segments.map((s, i) => {
    const id = s[0] ?? '';
    const where = `line ${i + 1} (${id})`;
    const e = (n: number): string => s[n] ?? '';
    const code = (codes: Codes, n: number): string => {
      const value = e(n);
      const words = codes[value];
      if (words === undefined) {
        throw new Error(
          `primer.ts has no words for ${id}${String(n).padStart(2, '0')} '${value}' at ${where}: add them`,
        );
      }
      return words;
    };
    /** `ELEMENT \`value\`` for the text after a meaning. */
    const ref = (n: number): string =>
      `${id}${String(n).padStart(2, '0')} ${c(e(n))}`;
    if (inSet > 0) {
      inSet++;
    }

    let name = id;
    let meaning: string;
    switch (id) {
      case 'ISA':
        loop = 'Interchange';
        isaControl = e(13);
        meaning = [
          `Interchange header: from ${c(e(6).trim())} (ISA06, ${code(isaQualifiers, 5)}) to ${c(e(8).trim())} (ISA08, ${code(isaQualifiers, 7)}),`,
          `sent ${e(9)} at ${clock(e(10))} (ISA09–10, \`YYMMDD\` and \`HHMM\`), control number ${c(e(13))} (ISA13), ${code(usages, 15)} (${ref(15)}), ${code(acknowledgments, 14)} (${ref(14)}).`,
          `Every ISA element has a fixed width, so the segment is always 106 characters. The character right after ${c('ISA')} sets the element separator (${c(content.charAt(3))}), ISA11 the repetition separator (${c(e(11))}), ISA16 the component separator (${c(e(16))}), and the character after ISA16 the segment terminator (${c('~')}).`,
        ].join(' ');
        break;
      case 'GS':
        loop = 'Functional group';
        gsControl = e(6);
        meaning = `Group header: a group of ${code(groupCodes, 1)} transactions (${ref(1)}) from ${c(e(2))} to ${c(e(3))}, sent ${isoDate(e(4))} at ${clock(e(5))}, control number ${c(e(6))} (GS06), following implementation guide ${c(e(8))} (GS08).`;
        break;
      case 'ST':
        loop = 'Transaction set';
        inSet = 1;
        stControl = e(2);
        meaning = `Transaction set header: an ${c(e(1))} (ST01), control number ${c(e(2))} (ST02), following guide ${c(e(3))} (ST03).`;
        break;
      case 'BGN':
        loop = 'Header';
        meaning = `Beginning segment: ${code(purposes, 1)} file (${ref(1)}), reference ${c(e(2))} (BGN02), created ${isoDate(e(3))} at ${clock(e(4))}. BGN08 ${c(e(8))} makes it ${code(actions, 8)}.`;
        break;
      case 'N1': {
        name = `N1*${e(1)}`;
        if (e(1) === '75') {
          loop = '2750';
          meaning = `The reporting category: ${code(categoryNames, 2)} (N102 ${c(e(2))}), for a participant (N101 ${c('75')}).`;
          break;
        }
        loop =
          e(1) === 'P5'
            ? '1000A'
            : e(1) === 'IN'
              ? '1000B'
              : e(1) === 'BO'
                ? '1000C'
                : '';
        meaning = `${code(entities, 1)}: ${c(e(2))} (N102), with ID ${c(e(4))} (N104), a ${code(entityIdQualifiers, 3)} (${ref(3)}). A real file has a real ID here; fixtures use placeholders.`;
        break;
      }
      case 'ACT':
        loop = '1100C';
        meaning = `The broker's account: ${c(e(1))} (ACT01)${e(6) === '' ? '' : `, and a second, ${c(e(6))} (ACT06)`}. A real file has a real account number here; fixtures use placeholders.`;
        break;
      case 'INS': {
        loop = '2000';
        const member =
          e(1) === 'Y'
            ? `the subscriber (${ref(1)}), ${code(relationships, 2)} (${ref(2)})`
            : e(1) === 'N'
              ? `a dependent (${ref(1)}), the subscriber's ${code(relationships, 2)} (${ref(2)})`
              : code({}, 1);
        const medicare =
          e(6) === '' ? '' : `, with ${code(medicarePlans, 6)} (${ref(6)})`;
        const employment =
          e(8) === ''
            ? ''
            : `, employment status ${code(employmentStatuses, 8)} (${ref(8)})`;
        const disabled =
          e(10) === ''
            ? ''
            : e(10) === 'Y'
              ? `, disabled (${ref(10)})`
              : e(10) === 'N'
                ? `, not disabled (${ref(10)})`
                : code({}, 10);
        const death =
          e(12) === ''
            ? ''
            : ` The member died on ${isoDate(e(12))} (${ref(12)}, a ${c(e(11))} date per ${ref(11)}).`;
        meaning = `A new member starts: ${member}. What happened: ${code(maintenanceTypes, 3)} (${ref(3)}), for the reason ${code(maintenanceReasons, 4)} (${ref(4)}). Benefit status ${code(benefitStatuses, 5)} (${ref(5)})${medicare}${employment}${disabled}.${death}`;
        break;
      }
      case 'REF':
        name = `REF*${e(1)}`;
        meaning =
          e(1) === 'ZZ'
            ? `The category’s value: ${code(partDIndicators, 2)} (REF02 ${c(e(2))}).`
            : `${code(references, 1)}: ${c(e(2))}.`;
        break;
      case 'LS':
        loop = '2700';
        meaning = `Additional reporting categories begin: ${code(reportingLoops, 1)} (${ref(1)}). Each LX after it is one category, and LE closes the loop.`;
        break;
      case 'LX':
        // After a coverage it opens loop 2310; after LS, a reporting category.
        if (loop === '2300') {
          loop = '2310';
          meaning = `The coverage's provider ${c(e(1))} (LX01). The NM1*P3 after it names them.`;
          break;
        }
        loop = '2710';
        meaning = `Reporting category ${c(e(1))} (LX01): ${code(reportingCategories, 1)}.`;
        break;
      case 'LE':
        loop = '2700';
        meaning = `Additional reporting categories end: LE01 ${c(e(1))} closes the LS loop.`;
        break;
      case 'COB': {
        loop = '2320';
        const policy =
          e(2) === '' ? '' : `, with policy number ${c(e(2))} (COB02)`;
        meaning = `Other insurance the member has: it is ${code(payerSequences, 1)} (${ref(1)})${policy}; ${code(coordinations, 3)} (${ref(3)}). A real file has a real policy number here; fixtures use placeholders.`;
        break;
      }
      case 'NM1': {
        name = `NM1*${e(1)}`;
        if (loop === '2320' || loop === '2330') {
          loop = '2330';
          if (e(2) !== '2') {
            code({}, 2);
          }
          meaning = `Who provides the other insurance: the ${code(otherInsurers, 1)} (${ref(1)}) ${c(e(3))} (NM103), an organization (NM102 \`2\`).`;
          break;
        }
        if (e(1) === '36') {
          loop = '2100D';
          if (e(2) !== '2') {
            code({}, 2);
          }
          meaning = `The member's ${code(nameEntities, 1)} (${ref(1)}): ${c(e(3))} (NM103), an organization (NM102 \`2\`).`;
          break;
        }
        if (e(1) === 'P3') {
          loop = '2310';
          meaning = `The member's ${code(nameEntities, 1)} (${ref(1)}): ${c(e(3))} (NM103), ${code(providerTypes, 2)} (${ref(2)}), with ID ${c(e(9))} (NM109), a ${code(providerIdQualifiers, 8)} (${ref(8)}); ${code(patientRelationships, 10)} (${ref(10)}). A real file has a real ID here; fixtures use placeholders.`;
          break;
        }
        loop = e(1) === '70' ? '2100B' : e(1) === '31' ? '2100C' : '2100A';
        if (e(1) === '31') {
          meaning = `Where the member's mail goes: the ${code(nameEntities, 1)} (${ref(1)}), sent when it differs from the residence. The N3 and N4 after it are that address.`;
          break;
        }
        const person = e(2) === '1' ? 'a person' : code({}, 2);
        const parts = [
          `last ${c(e(3))}`,
          `first ${c(e(4))}`,
          ...(e(5) === '' ? [] : [`middle ${c(e(5))}`]),
          ...(e(7) === '' ? [] : [`suffix ${c(e(7))}`]),
        ];
        const memberId =
          e(8) === ''
            ? 'No member ID: NM108–109 are left out, as for a newborn whose SSN isn’t on file yet.'
            : `${code(memberIdQualifiers, 8)} ${c(e(9))} (${ref(8)}, NM109).`;
        meaning = `Member name: the ${code(nameEntities, 1)} (${ref(1)}), ${person} (NM102), ${parts.join(', ')} (NM103–107). ${memberId}`;
        break;
      }
      case 'PER': {
        const ways: string[] = [];
        for (let n = 3; e(n) !== ''; n += 2) {
          ways.push(
            `${code(communicationTypes, n)} ${c(e(n + 1))} (${ref(n)}, PER${String(n + 1).padStart(2, '0')})`,
          );
        }
        const whom = e(1) === 'EP' ? "the member's employer" : 'the member';
        meaning = `How to reach ${whom}, the ${code(contactFunctions, 1)} (${ref(1)}): ${ways.join(', ')}. Fixtures use 555-01xx phone numbers and example.com addresses.`;
        break;
      }
      case 'N3':
        meaning = `Street address: ${c(e(1))}${e(2) === '' ? '' : ` and ${c(e(2))}`}.`;
        break;
      case 'N4':
        meaning = `City ${c(e(1))}, state ${c(e(2))}, ZIP code ${c(e(3))}.`;
        break;
      case 'DMG':
        if (e(1) !== 'D8') {
          code({}, 1);
        }
        meaning = `Demographics: born ${isoDate(e(2))} (DMG02, a ${c('D8')} date: \`CCYYMMDD\`), ${code(genders, 3)} (${ref(3)}).`;
        break;
      case 'ICM':
        meaning = `The member's income: $${c(e(2))} (ICM02), ${code(incomeFrequencies, 1)} (${ref(1)}).`;
        break;
      case 'AMT':
        meaning =
          loop === '2300'
            ? `An amount on the coverage: ${code(coverageAmounts, 1)} (${ref(1)}), $${c(e(2))} (AMT02).`
            : `An amount on the member's policy: ${code(memberAmounts, 1)} (${ref(1)}), $${c(e(2))} (AMT02).`;
        break;
      case 'HLH':
        meaning = `The member's health information: ${code(healthCodes, 1)} (${ref(1)}).`;
        break;
      case 'LUI':
        meaning = `A language of the member's: ${code(languageCodes, 2)} (${ref(2)}), for ${code(languageUses, 4)} (${ref(4)}).`;
        break;
      case 'DSB':
        loop = '2200';
        meaning = `A disability: ${code(disabilityTypes, 1)} (${ref(1)}). The DTP*360 and DTP*361 after it are when it begins and ends.`;
        break;
      case 'HD':
        loop = '2300';
        meaning = `A coverage: ${code(maintenanceTypes, 1)} (${ref(1)}) of ${code(lines, 3)} coverage (${ref(3)}), plan ${c(e(4))} (HD04), for ${code(levels, 5)} (${ref(5)}).`;
        break;
      case 'DTP':
        name = `DTP*${e(1)}`;
        if (e(2) !== 'D8') {
          code({}, 2);
        }
        meaning = `${code(dates, 1)} ${isoDate(e(3))}.`;
        break;
      case 'SE': {
        loop = 'Transaction set';
        if (e(1) !== String(inSet) || e(2) !== stControl) {
          throw new Error(`${where}: SE doesn’t close its ST`);
        }
        inSet = 0;
        sets++;
        meaning = `Transaction set trailer: the set has ${e(1)} segments, ST and SE included (SE01), and SE02 ${c(e(2))} repeats ST02.`;
        break;
      }
      case 'GE':
        loop = 'Functional group';
        if (e(1) !== String(sets) || e(2) !== gsControl) {
          throw new Error(`${where}: GE doesn’t close its GS`);
        }
        groups++;
        meaning = `Group trailer: the group has ${e(1)} transaction set${e(1) === '1' ? '' : 's'} (GE01), and GE02 ${c(e(2))} repeats GS06.`;
        break;
      case 'IEA':
        loop = 'Interchange';
        if (e(1) !== String(groups) || e(2) !== isaControl) {
          throw new Error(`${where}: IEA doesn’t close its ISA`);
        }
        meaning = `Interchange trailer: the interchange has ${e(1)} functional group${e(1) === '1' ? '' : 's'} (IEA01), and IEA02 ${c(e(2))} repeats ISA13.`;
        break;
      default:
        throw new Error(
          `primer.ts has no words for segment ${id} at ${where}: add them`,
        );
    }
    if (loop === '') {
      throw new Error(`primer.ts doesn’t know the loop of ${where}`);
    }
    return { line: i + 1, name, loop, meaning };
  });
}

/**
 * A Markdown table with every column padded to its widest cell, as `pnpm
 * format` (Biome) writes it, so the generated block passes `pnpm lint`.
 */
export function table(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): string[] {
  const all = [header, ...rows];
  const widths = header.map((_, i) =>
    Math.max(3, ...all.map((r) => (r[i] ?? '').length)),
  );
  const line = (r: readonly string[]): string =>
    `| ${widths.map((w, i) => (r[i] ?? '').padEnd(w)).join(' | ')} |`;
  return [
    line(header),
    line(widths.map((w) => '-'.repeat(w))),
    ...rows.map(line),
  ];
}

/** The generated block, markers included. */
export function primerSample(scenario: Scenario = primerScenario): string {
  const fixture = scenarioFixture(scenario);
  const rows = annotate(fixture.content).map((a) => [
    String(a.line),
    c(cell(a.name)),
    cell(a.loop),
    cell(a.meaning),
  ]);
  return [
    sampleBegin,
    '',
    `This is [\`${fixture.path}\`](../../${fixture.path}), the fixture of scenario \`${scenario.id}\`: ${scenario.description}`,
    '',
    'It has one segment per line, which X12 allows but doesn’t require: many files put every segment on one line.',
    '',
    '```text',
    fixture.content.trimEnd(),
    '```',
    '',
    'What each line says:',
    '',
    ...table(['Line', 'Segment', 'Loop', 'What it says'], rows),
    '',
    sampleEnd,
  ].join('\n');
}

/**
 * The primer with its generated block rewritten. `current` is the primer as
 * it is now; everything outside the markers is kept as is. Throws unless
 * each marker is there exactly once, the begin marker first.
 */
export function primerFixture(current: string): Fixture {
  const begin = current.indexOf(sampleBegin);
  const end = current.indexOf(sampleEnd);
  if (
    begin === -1 ||
    end < begin ||
    current.indexOf(sampleBegin, begin + 1) !== -1 ||
    current.indexOf(sampleEnd, end + 1) !== -1
  ) {
    throw new Error(
      `${primerPath} must have the generated-block markers exactly once each, begin before end`,
    );
  }
  return {
    path: primerPath,
    content: `${current.slice(0, begin)}${primerSample()}${current.slice(end + sampleEnd.length)}`,
  };
}
