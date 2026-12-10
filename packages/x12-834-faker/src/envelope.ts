// Wraps transaction-set bodies in ST/SE, GS/GE and ISA/IEA. The renderer, not
// the caller, writes every count and control number:
// - ISA13 and IEA02: `controlNumber` (default 1), IEA01: the number of groups
// - GS06 and GE02: 1, 2, … per group, GE01: the number of transaction sets
// - ST02 and SE02: 0001, 0002, … across the interchange, so each is unique
//   within its group and the file
// - SE01: the segments from ST to SE, both included
// Dates and times come from `asOf` and `time`, never from the system clock.
// Broken envelopes (wrong SE01, mismatched numbers) are made by changing the
// rendered output afterwards, not here.
import { formatCcyymmdd, type PlainDate } from './dates.ts';
import {
  type Delimiters,
  type IsaFields,
  isa,
  type Segment,
} from './segment.ts';

/** A transaction set's body: the segments between ST and SE. */
export interface TransactionSet {
  /** ST01, for example `834`. */
  readonly code: string;
  /** ST03 and GS08, for example `005010X220A1`. */
  readonly implementation: string;
  readonly segments: readonly Segment[];
}

/** One GS/GE group. Every transaction set in it shares GS08. */
export interface FunctionalGroup {
  /** GS01, for example `BE` for an 834. */
  readonly functionalId: string;
  /** GS02. */
  readonly senderCode: string;
  /** GS03. */
  readonly receiverCode: string;
  readonly transactionSets: readonly TransactionSet[];
}

export interface EnvelopeOptions {
  /** The ISA values other than the date, time and control number. */
  readonly interchange: Omit<IsaFields, 'date' | 'time' | 'controlNumber'>;
  /** ISA13 and IEA02. Default 1. */
  readonly controlNumber?: number;
  /** The date written to ISA09 and GS04. */
  readonly asOf: PlainDate;
  /** `HHMM`, written to ISA10 and GS05. Default `0000`. */
  readonly time?: string;
  readonly groups: readonly FunctionalGroup[];
  readonly delimiters: Delimiters;
}

const envelopeIds = new Set(['ISA', 'IEA', 'GS', 'GE', 'ST', 'SE']);

/** Returns the whole interchange, ISA to IEA, as segments ready to serialize. */
export function renderEnvelope(options: EnvelopeOptions): Segment[] {
  const { asOf, groups, delimiters } = options;
  const time = options.time ?? '0000';
  if (!/^([01]\d|2[0-3])[0-5]\d$/.test(time)) {
    throw new RangeError(`time must be HHMM, got '${time}'`);
  }
  if (groups.length === 0) {
    throw new RangeError('an interchange needs at least one group');
  }
  const date = formatCcyymmdd(asOf);
  const controlNumber = options.controlNumber ?? 1;
  const isaSegment = isa(
    {
      ...options.interchange,
      date: date.slice(2),
      time,
      controlNumber,
    },
    delimiters,
  );

  const out: Segment[] = [isaSegment];
  let setNumber = 0;
  groups.forEach((group, g) => {
    if (group.transactionSets.length === 0) {
      throw new RangeError(`group ${g + 1} needs at least one transaction set`);
    }
    const version = group.transactionSets[0]?.implementation as string;
    const groupNumber = String(g + 1);
    out.push({
      id: 'GS',
      elements: [
        group.functionalId,
        group.senderCode,
        group.receiverCode,
        date,
        time,
        groupNumber,
        'X',
        version,
      ],
    });
    for (const set of group.transactionSets) {
      if (set.implementation !== version) {
        throw new RangeError(
          `group ${g + 1} mixes ${version} and ${set.implementation}`,
        );
      }
      for (const segment of set.segments) {
        if (envelopeIds.has(segment.id)) {
          throw new RangeError(
            `a transaction set body can't contain ${segment.id}; the renderer writes it`,
          );
        }
      }
      setNumber++;
      const setControl = String(setNumber).padStart(4, '0');
      out.push({
        id: 'ST',
        elements: [set.code, setControl, set.implementation],
      });
      out.push(...set.segments);
      out.push({
        id: 'SE',
        elements: [String(set.segments.length + 2), setControl],
      });
    }
    out.push({
      id: 'GE',
      elements: [String(group.transactionSets.length), groupNumber],
    });
  });
  out.push({
    id: 'IEA',
    elements: [String(groups.length), isaSegment.elements[12] as string],
  });
  return out;
}
