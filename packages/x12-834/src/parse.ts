import {
  type Envelope,
  type Loop,
  type LoopContent,
  matchLoops,
  type ParseResult,
  type PositionedSegment,
  parseEnvelopes,
  readSegments,
  X12Error,
  type X12Issue,
} from '@edigami/x12-core';
import type {
  Address,
  BenefitEnrollment,
  Coverage,
  Demographics,
  Disability,
  Enrollment834File,
  Header,
  IncorrectMember,
  Member,
  Party,
  PersonName,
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
  for (const item of readSegments([text])) {
    if (item.type === 'issue') issues.push(item.issue);
    else if (item.type === 'segment') segments.push(item);
  }
  const envelopes = parseEnvelopes(segments);
  issues.push(...envelopes.issues);

  const transactionSets: BenefitEnrollment[] = [];
  for (const set of envelopesNamed(envelopes.value, 'transaction-set')) {
    const body = set.content.filter(
      (item): item is PositionedSegment => !('spec' in item),
    );
    const tree = matchLoops(body, benefitEnrollmentSpec, set.opener);
    issues.push(...tree.issues);
    transactionSets.push(enrollmentOf(tree.value));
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

/** Every envelope named `name`, at any depth, in file order. */
function envelopesNamed(
  content: readonly (Envelope | PositionedSegment)[],
  name: string,
): Envelope[] {
  return content.flatMap((item) =>
    'spec' in item
      ? item.spec.name === name
        ? [item]
        : envelopesNamed(item.content, name)
      : [],
  );
}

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
function optional<K extends string>(
  key: K,
  value: string,
): { readonly [P in K]?: string } {
  return value === '' ? {} : ({ [key]: value } as { [P in K]: string });
}

/** A `D8` date (`CCYYMMDD`) as an ISO string; any other text as sent. */
const isoDate = (text: string) =>
  /^\d{8}$/.test(text)
    ? `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`
    : text;

/** The DTP date with qualifier `qualifier` directly in `content`. */
const dateIn = (content: readonly LoopContent[], qualifier: string) =>
  isoDate(element(segmentIn(content, 'DTP', qualifier), 3));

function enrollmentOf(content: readonly LoopContent[]): BenefitEnrollment {
  return {
    header: headerOf(content),
    sponsor: partyOf(loopsIn(content, '1000A')[0]),
    payer: partyOf(loopsIn(content, '1000B')[0]),
    members: loopsIn(content, '2000').map(memberOf),
  };
}

function headerOf(content: readonly LoopContent[]): Header {
  const bgn = segmentIn(content, 'BGN');
  return {
    purpose: element(bgn, 1),
    reference: element(bgn, 2),
    date: isoDate(element(bgn, 3)),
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

function memberOf({ content }: Loop): Member {
  const ins = segmentIn(content, 'INS');
  const name = loopsIn(content, '2100A')[0]?.content ?? [];
  const nm1 = segmentIn(name, 'NM1');
  const address = addressOf(name);
  const demographics = demographicsOf(name);
  const incorrect = loopsIn(content, '2100B')[0];
  const mailing = loopsIn(content, '2100C')[0];
  const mailingAddress = mailing && addressOf(mailing.content);
  const disabled = element(ins, 10);
  const disabilities = loopsIn(content, '2200').map(disabilityOf);
  const categories = loopsIn(content, '2700').map(reportingCategoryOf);
  return {
    subscriber: element(ins, 1) === 'Y',
    relationship: element(ins, 2),
    maintenanceType: element(ins, 3),
    maintenanceReason: element(ins, 4),
    benefitStatus: element(ins, 5),
    ...optional('employmentStatus', element(ins, 8)),
    ...(disabled === '' ? {} : { disabled: disabled === 'Y' }),
    subscriberId: element(segmentIn(content, 'REF', '0F'), 2),
    ...optional('groupNumber', element(segmentIn(content, 'REF', '1L'), 2)),
    name: personNameOf(nm1),
    ...ssnOf(nm1),
    ...(address === undefined ? {} : { address }),
    ...(demographics === undefined ? {} : { demographics }),
    ...(incorrect === undefined
      ? {}
      : { incorrect: incorrectOf(incorrect.content) }),
    ...(mailingAddress === undefined ? {} : { mailingAddress }),
    ...(disabilities.length === 0 ? {} : { disabilities }),
    coverages: loopsIn(content, '2300').map(coverageOf),
    ...(categories.length === 0 ? {} : { reportingCategories: categories }),
  };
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
  return { birthDate: isoDate(element(dmg, 2)), gender: element(dmg, 3) };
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
  };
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
    ...optional('date', dateIn(category, '007')),
  };
}

function coverageOf({ content }: Loop): Coverage {
  const hd = segmentIn(content, 'HD');
  return {
    maintenanceType: element(hd, 1),
    insuranceLine: element(hd, 3),
    ...optional('plan', element(hd, 4)),
    ...optional('coverageLevel', element(hd, 5)),
    ...optional('start', dateIn(content, '348')),
    ...optional('end', dateIn(content, '349')),
  };
}
