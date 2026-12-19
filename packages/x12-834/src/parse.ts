import {
  type Envelope,
  type Loop,
  type LoopContent,
  matchLoops,
  type ParseResult,
  type PositionedSegment,
  parseEnvelopes,
  readSegments,
  standardEnvelopeSpecs,
  toIsoDate,
  X12Error,
  type X12Issue,
} from '@edigami/x12-core';
import type {
  Address,
  Amount,
  BenefitEnrollment,
  Broker,
  BrokerAccount,
  Communication,
  Coverage,
  CoverageProvider,
  DateRange,
  Demographics,
  Disability,
  Enrollment834File,
  Header,
  HealthInformation,
  Income,
  IncorrectMember,
  Language,
  Location,
  Member,
  MemberEmployer,
  OtherInsurance,
  OtherInsurer,
  Party,
  PersonName,
  ProviderChange,
  ReferenceId,
  ReportingCategory,
} from './model.ts';
import { benefitEnrollmentSpec } from './spec.ts';

/**
 * Reads an 834 file (RFC 00003, decision 5) into the typed model, with every
 * issue found on the way. It never throws for bad data, only for a
 * programmer error such as a non-string argument: `value` holds what was
 * read even when there are issues.
 */
export function tryParse(text: string): ParseResult<Enrollment834File> {
  if (typeof text !== 'string') {
    throw new TypeError(`tryParse expects a string, got ${typeof text}`);
  }
  const issues: X12Issue[] = [];
  const segments: PositionedSegment[] = [];
  let separators: Separators = { component: ':', repetition: '^' };
  for (const item of readSegments([text])) {
    if (item.type === 'issue') issues.push(item.issue);
    else if (item.type === 'segment') segments.push(item);
    else if (item.type === 'delimiters') {
      const { component, repetition } = item.delimiters;
      separators = { component, repetition };
    }
  }
  const envelopes = parseEnvelopes(
    segments,
    standardEnvelopeSpecs,
    text.length,
  );
  issues.push(...envelopes.issues);

  const transactionSets: BenefitEnrollment[] = [];
  for (const set of supportedSets(envelopes.value, issues)) {
    const body = set.content.filter(
      (item): item is PositionedSegment => !('spec' in item),
    );
    const tree = matchLoops(body, benefitEnrollmentSpec, set.opener);
    issues.push(...tree.issues);
    transactionSets.push(enrollmentOf(tree.value, separators));
  }
  // Issues in the order of the text, whichever step found them.
  issues.sort((a, b) => a.offset - b.offset);
  return { value: { transactionSets }, issues };
}

/**
 * Reads an 834 file like {@link tryParse}, and throws an `X12Error` holding
 * every issue when there is any.
 */
export function parse(text: string): { readonly value: Enrollment834File } {
  const { value, issues } = tryParse(text);
  if (issues.length > 0) throw new X12Error(issues);
  return { value };
}

/**
 * The transaction sets in `content`, at any depth and in file order, that
 * name the guide the spec is written for. A functional group whose GS08
 * names another guide is skipped whole, with one `unsupported-version`
 * issue; a transaction set whose ST03 does is skipped with its own.
 */
function supportedSets(
  content: readonly (Envelope | PositionedSegment)[],
  issues: X12Issue[],
): Envelope[] {
  return content.flatMap((item) => {
    if (!('spec' in item)) return [];
    const position = versionPosition[item.spec.name];
    if (position !== undefined) {
      const issue = versionIssue(item.opener, position);
      if (issue !== undefined) {
        issues.push(issue);
        return [];
      }
    }
    return item.spec.name === 'transaction-set'
      ? [item]
      : supportedSets(item.content, issues);
  });
}

/** Where each envelope's opener names the guide: GS08 and ST03. */
const versionPosition: { readonly [name: string]: number } = {
  'functional-group': 8,
  'transaction-set': 3,
};

/** An `unsupported-version` issue when element `position` of `opener` isn't the spec's guide. */
function versionIssue(
  opener: PositionedSegment,
  position: number,
): X12Issue | undefined {
  const expected = benefitEnrollmentSpec.implementation;
  const actual = element(opener, position);
  if (actual === expected) return undefined;
  const name = `${opener.id}${String(position).padStart(2, '0')}`;
  const skipped = opener.id === 'GS' ? 'functional group' : 'transaction set';
  return {
    kind: 'unsupported-version',
    severity: 'error',
    segment: opener.id,
    element: name,
    expected,
    actual,
    message: `Only guide ${expected} is read; ${name} is '${actual}', so this ${skipped} is skipped`,
    offset: elementOffset(opener, position),
    segmentNumber: opener.segmentNumber,
  };
}

/** Where element `position` (from 1) of `segment` starts in the text. */
const elementOffset = (segment: PositionedSegment, position: number) =>
  segment.elements
    .slice(0, position - 1)
    .reduce(
      (offset, value) => offset + value.length + 1,
      segment.offset + segment.id.length + 1,
    );

const isLoop = (item: LoopContent): item is Loop => 'loop' in item;

/** The repeats of loop `id` directly in `content`. */
const loopsIn = (content: readonly LoopContent[], id: string) =>
  content.filter((item): item is Loop => isLoop(item) && item.loop === id);

/** The segments directly in `content`, loops left out. */
const segmentsIn = (content: readonly LoopContent[]) =>
  content.filter((item): item is PositionedSegment => !isLoop(item));

/** The first segment `id` directly in `content`, with element 1 `qualifier` if given. */
const segmentIn = (
  content: readonly LoopContent[],
  id: string,
  qualifier?: string,
) =>
  segmentsIn(content).find(
    (s) =>
      s.id === id && (qualifier === undefined || s.elements[0] === qualifier),
  );

/** Element `position` (from 1) of `segment`, `''` when absent. */
const element = (segment: PositionedSegment | undefined, position: number) =>
  segment?.elements[position - 1] ?? '';

/** `{ [key]: value }`, or `{}` when the file leaves the value out. */
function optional<K extends string, V extends string | DateRange>(
  key: K,
  value: V,
): { readonly [P in K]?: V } {
  return value === '' ? {} : ({ [key]: value } as { [P in K]: V });
}

/**
 * A date in `format`: `D8` as an ISO string. Text in another format, or
 * that isn't a real date (an `invalid-date` issue), stays as sent.
 */
const dateOf = (format: string, text: string) =>
  (format === 'D8' && toIsoDate(text)) || text;

/**
 * A date or period in `format`: an `RD8` period as a {@link DateRange},
 * anything else as {@link dateOf} reads it.
 */
function periodOf(format: string, text: string): string | DateRange {
  if (format !== 'RD8') return dateOf(format, text);
  const [first = '', last = '', ...rest] = text.split('-');
  const start = toIsoDate(first);
  const end = toIsoDate(last);
  return rest.length === 0 && start !== undefined && end !== undefined
    ? { start, end }
    : text;
}

/** The DTP with qualifier `qualifier` directly in `content`. */
const dtpIn = (content: readonly LoopContent[], qualifier: string) =>
  segmentIn(content, 'DTP', qualifier);

/** The date of that DTP, where the guide allows only `D8`. */
const dateIn = (content: readonly LoopContent[], qualifier: string) => {
  const dtp = dtpIn(content, qualifier);
  return dateOf(element(dtp, 2), element(dtp, 3));
};

/** The date or period of that DTP, where the guide allows `D8` or `RD8`. */
const periodIn = (content: readonly LoopContent[], qualifier: string) => {
  const dtp = dtpIn(content, qualifier);
  return periodOf(element(dtp, 2), element(dtp, 3));
};

/**
 * ISA16, which splits a composite element such as INS06, and ISA11, which
 * splits the repetitions of a repeating element such as COB04.
 */
interface Separators {
  readonly component: string;
  readonly repetition: string;
}

function enrollmentOf(
  content: readonly LoopContent[],
  separators: Separators,
): BenefitEnrollment {
  const brokers = loopsIn(content, '1000C').map(brokerOf);
  return {
    header: headerOf(content),
    sponsor: partyOf(loopsIn(content, '1000A')[0]),
    payer: partyOf(loopsIn(content, '1000B')[0]),
    ...(brokers.length === 0 ? {} : { brokers }),
    members: loopsIn(content, '2000').map((loop) => memberOf(loop, separators)),
  };
}

function headerOf(content: readonly LoopContent[]): Header {
  const bgn = segmentIn(content, 'BGN');
  return {
    purpose: element(bgn, 1),
    reference: element(bgn, 2),
    date: dateOf('D8', element(bgn, 3)),
    time: element(bgn, 4),
    action: element(bgn, 8),
    ...optional('policyNumber', element(segmentIn(content, 'REF', '38'), 2)),
  };
}

function partyOf(loop: Loop | undefined): Party {
  const n1 = segmentIn(loop?.content ?? [], 'N1');
  return {
    name: element(n1, 2),
    idQualifier: element(n1, 3),
    id: element(n1, 4),
  };
}

/** Loop 1000C: its N1 and, in 1100C, its ACT. */
function brokerOf({ content }: Loop): Broker {
  const n1 = segmentIn(content, 'N1');
  const account = loopsIn(content, '1100C')[0];
  return {
    role: element(n1, 1),
    name: element(n1, 2),
    idQualifier: element(n1, 3),
    id: element(n1, 4),
    ...(account === undefined ? {} : { account: accountOf(account.content) }),
  };
}

/** Loop 1100C: ACT01 and, if sent, ACT06. */
function accountOf(content: readonly LoopContent[]): BrokerAccount {
  const act = segmentIn(content, 'ACT');
  return {
    number: element(act, 1),
    ...optional('secondNumber', element(act, 6)),
  };
}

function memberOf({ content }: Loop, separators: Separators): Member {
  const ins = segmentIn(content, 'INS');
  const name = loopsIn(content, '2100A')[0]?.content ?? [];
  const nm1 = segmentIn(name, 'NM1');
  const contact = contactOf(segmentIn(name, 'PER'));
  const address = addressOf(name);
  const demographics = demographicsOf(name);
  const amounts = amountsOf(name);
  const languages = segmentsIn(name)
    .filter((s) => s.id === 'LUI')
    .map(languageOf);
  const references = segmentsIn(content)
    .filter(
      (s) => s.id === 'REF' && !['0F', '1L', 'F6'].includes(element(s, 1)),
    )
    .map(referenceOf);
  const incorrect = loopsIn(content, '2100B')[0];
  const mailing = loopsIn(content, '2100C')[0];
  const mailingAddress = mailing && addressOf(mailing.content);
  const employers = loopsIn(content, '2100D').map(employerOf);
  const disabled = element(ins, 10);
  const disabilities = loopsIn(content, '2200').map(disabilityOf);
  const categories = loopsIn(content, '2700').map(reportingCategoryOf);
  return {
    subscriber: element(ins, 1) === 'Y',
    relationship: element(ins, 2),
    maintenanceType: element(ins, 3),
    maintenanceReason: element(ins, 4),
    benefitStatus: element(ins, 5),
    ...optional(
      'medicarePlan',
      element(ins, 6).split(separators.component)[0] ?? '',
    ),
    ...optional('employmentStatus', element(ins, 8)),
    ...(disabled === '' ? {} : { disabled: disabled === 'Y' }),
    ...optional('deathDate', dateOf(element(ins, 11), element(ins, 12))),
    subscriberId: element(segmentIn(content, 'REF', '0F'), 2),
    ...optional('groupNumber', element(segmentIn(content, 'REF', '1L'), 2)),
    ...optional(
      'medicareClaimNumber',
      element(segmentIn(content, 'REF', 'F6'), 2),
    ),
    ...(references.length === 0 ? {} : { references }),
    ...optional('retirementDate', dateIn(content, '286')),
    ...optional('medicareStart', dateIn(content, '338')),
    ...optional('maintenanceEffectiveDate', dateIn(content, '303')),
    ...optional('medicaidStart', dateIn(content, '473')),
    ...optional('medicaidEnd', dateIn(content, '474')),
    name: personNameOf(nm1),
    ...ssnOf(nm1),
    ...(contact.length === 0 ? {} : { contact }),
    ...(address === undefined ? {} : { address }),
    ...(demographics === undefined ? {} : { demographics }),
    ...incomeOf(segmentIn(name, 'ICM')),
    ...(amounts.length === 0 ? {} : { amounts }),
    ...healthOf(segmentIn(name, 'HLH')),
    ...(languages.length === 0 ? {} : { languages }),
    ...(incorrect === undefined
      ? {}
      : { incorrect: incorrectOf(incorrect.content) }),
    ...(mailingAddress === undefined ? {} : { mailingAddress }),
    ...(employers.length === 0 ? {} : { employers }),
    ...(disabilities.length === 0 ? {} : { disabilities }),
    coverages: loopsIn(content, '2300').map((loop) =>
      coverageOf(loop, separators),
    ),
    ...(categories.length === 0 ? {} : { reportingCategories: categories }),
  };
}

/** ICM01–ICM05: the member's income, or `{}` when ICM isn't sent. */
function incomeOf(icm: PositionedSegment | undefined): {
  readonly income?: Income;
} {
  if (icm === undefined) return {};
  return {
    income: {
      frequency: element(icm, 1),
      amount: element(icm, 2),
      ...optional('hours', element(icm, 3)),
      ...optional('location', element(icm, 4)),
      ...optional('salaryGrade', element(icm, 5)),
    },
  };
}

/** HLH01–HLH03: the member's health information, or `{}` when HLH isn't sent. */
function healthOf(hlh: PositionedSegment | undefined): {
  readonly health?: HealthInformation;
} {
  if (hlh === undefined) return {};
  return {
    health: {
      code: element(hlh, 1),
      ...optional('height', element(hlh, 2)),
      ...optional('weight', element(hlh, 3)),
    },
  };
}

/** LUI01–LUI04: one of the member's languages. */
const languageOf = (lui: PositionedSegment): Language => ({
  ...optional('qualifier', element(lui, 1)),
  ...optional('code', element(lui, 2)),
  ...optional('description', element(lui, 3)),
  ...optional('use', element(lui, 4)),
});

/** AMT01–AMT02 of each AMT directly in `content`, in file order. */
const amountsOf = (content: readonly LoopContent[]): Amount[] =>
  segmentsIn(content)
    .filter((s) => s.id === 'AMT')
    .map((amt) => ({ qualifier: element(amt, 1), amount: element(amt, 2) }));

/** PER03–PER08: each type and number pair sent, in file order. */
function contactOf(per: PositionedSegment | undefined): Communication[] {
  return [3, 5, 7]
    .filter((at) => element(per, at) !== '')
    .map((at) => ({ type: element(per, at), number: element(per, at + 1) }));
}

/** NM103–NM107: a person's name. */
function personNameOf(nm1: PositionedSegment | undefined): PersonName {
  return {
    last: element(nm1, 3),
    ...optional('first', element(nm1, 4)),
    ...optional('middle', element(nm1, 5)),
    ...optional('suffix', element(nm1, 7)),
  };
}

/** NM109 as `ssn`, when NM108 says it is one (`34`). */
const ssnOf = (nm1: PositionedSegment | undefined) =>
  element(nm1, 8) === '34' ? optional('ssn', element(nm1, 9)) : {};

/** The DMG directly in `content`. */
function demographicsOf(
  content: readonly LoopContent[],
): Demographics | undefined {
  const dmg = segmentIn(content, 'DMG');
  if (dmg === undefined) return undefined;
  return {
    birthDate: dateOf(element(dmg, 1), element(dmg, 2)),
    gender: element(dmg, 3),
  };
}

/** Loop 2100B: NM1*70 and its DMG. */
function incorrectOf(content: readonly LoopContent[]): IncorrectMember {
  const nm1 = segmentIn(content, 'NM1');
  const demographics = demographicsOf(content);
  return {
    name: personNameOf(nm1),
    ...ssnOf(nm1),
    ...(demographics === undefined ? {} : { demographics }),
  };
}

function addressOf(content: readonly LoopContent[]): Address | undefined {
  const n3 = segmentIn(content, 'N3');
  const n4 = segmentIn(content, 'N4');
  if (n3 === undefined && n4 === undefined) return undefined;
  return {
    lines: [element(n3, 1), element(n3, 2)].filter((line) => line !== ''),
    city: element(n4, 1),
    ...optional('state', element(n4, 2)),
    ...optional('zip', element(n4, 3)),
    ...locationOf(n4),
  };
}

function locationOf(n4: PositionedSegment | undefined): {
  readonly location?: Location;
} {
  const qualifier = element(n4, 5);
  const id = element(n4, 6);
  return qualifier === '' && id === '' ? {} : { location: { qualifier, id } };
}

function referenceOf(ref: PositionedSegment): ReferenceId {
  return { qualifier: element(ref, 1), id: element(ref, 2) };
}

function disabilityOf({ content }: Loop): Disability {
  return {
    type: element(segmentIn(content, 'DSB'), 1),
    ...optional('start', dateIn(content, '360')),
    ...optional('end', dateIn(content, '361')),
  };
}

/** Loop 2700: its 2750's N1*75 name, REF and DTP*007. */
function reportingCategoryOf({ content }: Loop): ReportingCategory {
  const category = loopsIn(content, '2750')[0]?.content ?? [];
  const ref = segmentIn(category, 'REF');
  return {
    name: element(segmentIn(category, 'N1'), 2),
    ...optional('referenceQualifier', element(ref, 1)),
    ...optional('reference', element(ref, 2)),
    ...optional('date', periodIn(category, '007')),
  };
}

function coverageOf({ content }: Loop, separators: Separators): Coverage {
  const hd = segmentIn(content, 'HD');
  const providers = loopsIn(content, '2310').map(providerOf);
  const otherInsurance = loopsIn(content, '2320').map((loop) =>
    otherInsuranceOf(loop, separators),
  );
  const amounts = amountsOf(content);
  return {
    maintenanceType: element(hd, 1),
    insuranceLine: element(hd, 3),
    ...optional('plan', element(hd, 4)),
    ...optional('coverageLevel', element(hd, 5)),
    ...optional('start', periodIn(content, '348')),
    ...optional('end', periodIn(content, '349')),
    ...optional('signatureDate', periodIn(content, '300')),
    ...optional('maintenanceEffectiveDate', periodIn(content, '303')),
    ...optional(
      'clientReportingCategory',
      element(segmentIn(content, 'REF', '17'), 2),
    ),
    ...(amounts.length === 0 ? {} : { amounts }),
    ...(providers.length === 0 ? {} : { providers }),
    ...(otherInsurance.length === 0 ? {} : { otherInsurance }),
  };
}

/** Loop 2310: its NM1, N3, N4, PERs and PLA. */
function providerOf({ content }: Loop): CoverageProvider {
  const nm1 = segmentIn(content, 'NM1');
  const address = addressOf(content);
  const contact = segmentsIn(content)
    .filter((s) => s.id === 'PER')
    .flatMap(contactOf);
  const pla = segmentIn(content, 'PLA');
  return {
    role: element(nm1, 1),
    entityType: element(nm1, 2),
    ...optional('name', element(nm1, 3)),
    ...optional('first', element(nm1, 4)),
    ...optional('middle', element(nm1, 5)),
    ...optional('suffix', element(nm1, 7)),
    ...optional('idQualifier', element(nm1, 8)),
    ...optional('id', element(nm1, 9)),
    relationship: element(nm1, 10),
    ...(address === undefined ? {} : { address }),
    ...(contact.length === 0 ? {} : { contact }),
    ...(pla === undefined ? {} : { change: providerChangeOf(pla) }),
  };
}

/** PLA03 and PLA05: when the provider changed, and why. */
const providerChangeOf = (pla: PositionedSegment): ProviderChange => ({
  date: dateOf('D8', element(pla, 3)),
  reason: element(pla, 5),
});

/** Loop 2320: its COB, REFs, DTP*344 and DTP*345, and the 2330 loops. */
function otherInsuranceOf(
  { content }: Loop,
  separators: Separators,
): OtherInsurance {
  const cob = segmentIn(content, 'COB');
  const serviceTypes = element(cob, 4)
    .split(separators.repetition)
    .filter((code) => code !== '');
  const references = segmentsIn(content)
    .filter((s) => s.id === 'REF')
    .map(referenceOf);
  const insurers = loopsIn(content, '2330').map(otherInsurerOf);
  return {
    payerSequence: element(cob, 1),
    ...optional('policyNumber', element(cob, 2)),
    coordination: element(cob, 3),
    ...(serviceTypes.length === 0 ? {} : { serviceTypes }),
    ...(references.length === 0 ? {} : { references }),
    ...optional('start', dateIn(content, '344')),
    ...optional('end', dateIn(content, '345')),
    ...(insurers.length === 0 ? {} : { insurers }),
  };
}

/** Loop 2100D: its NM1, PER, N3 and N4. */
function employerOf({ content }: Loop): MemberEmployer {
  const nm1 = segmentIn(content, 'NM1');
  const per = segmentIn(content, 'PER');
  const contact = contactOf(per);
  const address = addressOf(content);
  return {
    entityType: element(nm1, 2),
    ...optional('name', element(nm1, 3)),
    ...optional('first', element(nm1, 4)),
    ...optional('middle', element(nm1, 5)),
    ...optional('suffix', element(nm1, 7)),
    ...optional('idQualifier', element(nm1, 8)),
    ...optional('id', element(nm1, 9)),
    ...optional('contactName', element(per, 2)),
    ...(contact.length === 0 ? {} : { contact }),
    ...(address === undefined ? {} : { address }),
  };
}

/** Loop 2330: its NM1, N3, N4 and PER. */
function otherInsurerOf({ content }: Loop): OtherInsurer {
  const nm1 = segmentIn(content, 'NM1');
  const address = addressOf(content);
  const contact = contactOf(segmentIn(content, 'PER'));
  return {
    entity: element(nm1, 1),
    entityType: element(nm1, 2),
    ...optional('name', element(nm1, 3)),
    ...optional('idQualifier', element(nm1, 8)),
    ...optional('id', element(nm1, 9)),
    ...(address === undefined ? {} : { address }),
    ...(contact.length === 0 ? {} : { contact }),
  };
}
