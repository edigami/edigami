// Turns a domain model into segments. The renderer only maps fields to
// elements: it makes no choices and checks no business rules. Defaults come
// from the builder and profiles, rules run inside `.build()`. Missing optional
// fields leave their elements empty, and the serializer drops trailing empty
// elements.
import { formatCcyymmdd } from './dates.ts';
import { type EnvelopeOptions, renderEnvelope } from './envelope.ts';
import type {
  Address,
  Coverage,
  Disability,
  Enrollment834,
  IncorrectMember,
  MedicarePartD,
  Member,
} from './model.ts';
import { type Delimiters, defaultDelimiters, type Segment } from './segment.ts';

/** The 834 implementation this renderer writes: ST03 and GS08. */
export const implementation834 = '005010X220A1';

/** The ISA values and GS02/GS03 codes for a model's sender and receiver. */
export interface EnvelopeParties {
  readonly interchange: EnvelopeOptions['interchange'];
  readonly senderCode: string;
  readonly receiverCode: string;
}

/** Reads a model's sender and receiver IDs for the envelope. */
export function envelopeParties(model: Enrollment834): EnvelopeParties {
  const { interchange } = model;
  return {
    interchange: {
      senderQualifier: interchange.senderQualifier,
      senderId: interchange.senderId,
      receiverQualifier: interchange.receiverQualifier,
      receiverId: interchange.receiverId,
      usage: interchange.usage,
    },
    senderCode: interchange.groupSenderCode,
    receiverCode: interchange.groupReceiverCode,
  };
}

/** Returns the whole interchange, ISA to IEA, for one 834 transaction set. */
export function render834(
  model: Enrollment834,
  delimiters: Delimiters = defaultDelimiters,
): Segment[] {
  const { interchange, senderCode, receiverCode } = envelopeParties(model);
  return renderEnvelope({
    interchange,
    asOf: model.asOf,
    time: model.time,
    groups: [
      {
        functionalId: 'BE',
        senderCode,
        receiverCode,
        transactionSets: [
          {
            code: '834',
            implementation: implementation834,
            segments: render834Body(model),
          },
        ],
      },
    ],
    delimiters,
  });
}

/**
 * Returns the segments between ST and SE: BGN, REF*38 if there is a policy
 * number, 1000A, 1000B, a 1000C for each broker (with its 1100C if it has
 * an account) and every member.
 */
export function render834Body(model: Enrollment834): Segment[] {
  const { header, sponsor, payer } = model;
  return [
    {
      id: 'BGN',
      elements: [
        header.purpose,
        header.reference,
        formatCcyymmdd(model.asOf),
        model.time,
        '',
        '',
        '',
        header.action,
      ],
    },
    ...(header.policyNumber === undefined
      ? []
      : [{ id: 'REF', elements: ['38', header.policyNumber] }]),
    {
      id: 'N1',
      elements: ['P5', sponsor.name, sponsor.idQualifier, sponsor.id],
    },
    { id: 'N1', elements: ['IN', payer.name, payer.idQualifier, payer.id] },
    ...(model.brokers ?? []).flatMap((b): Segment[] => [
      { id: 'N1', elements: ['BO', b.name, b.idQualifier, b.id] },
      ...(b.account === undefined
        ? []
        : [
            {
              id: 'ACT',
              elements: [
                b.account.number,
                '',
                '',
                '',
                '',
                b.account.secondNumber ?? '',
              ],
            },
          ]),
    ]),
    ...model.members.flatMap(renderMember),
  ];
}

function renderMember(member: Member): Segment[] {
  const out: Segment[] = [
    {
      id: 'INS',
      elements: [
        member.subscriber ? 'Y' : 'N',
        member.relationship,
        member.maintenanceType,
        member.maintenanceReason,
        member.benefitStatus,
        member.medicarePlan ?? '',
        '',
        member.employmentStatus ?? '',
        '',
        member.disabled === undefined ? '' : member.disabled ? 'Y' : 'N',
        member.deathDate === undefined ? '' : 'D8',
        member.deathDate === undefined ? '' : formatCcyymmdd(member.deathDate),
      ],
    },
    { id: 'REF', elements: ['0F', member.subscriberId] },
  ];
  if (member.groupNumber !== undefined) {
    out.push({ id: 'REF', elements: ['1L', member.groupNumber] });
  }
  if (member.medicareClaimNumber !== undefined) {
    out.push({ id: 'REF', elements: ['F6', member.medicareClaimNumber] });
  }
  if (member.retirementDate !== undefined) {
    out.push({
      id: 'DTP',
      elements: ['286', 'D8', formatCcyymmdd(member.retirementDate)],
    });
  }
  if (member.medicareStart !== undefined) {
    out.push({
      id: 'DTP',
      elements: ['338', 'D8', formatCcyymmdd(member.medicareStart)],
    });
  }
  const {
    name,
    ssn,
    contact,
    address,
    demographics,
    income,
    amounts,
    health,
    languages,
    incorrect,
    mailingAddress,
    employer,
  } = member;
  out.push({
    id: 'NM1',
    elements: [
      incorrect === undefined ? 'IL' : '74',
      '1',
      name.last,
      name.first,
      name.middle ?? '',
      '',
      name.suffix ?? '',
      ssn === undefined ? '' : '34',
      ssn ?? '',
    ],
  });
  if (contact !== undefined) {
    // PER02, the contact's name, is left out: the member is the contact.
    out.push({
      id: 'PER',
      elements: ['IP', '', ...contact.flatMap((c) => [c.type, c.number])],
    });
  }
  if (address !== undefined) {
    out.push(...renderAddress(address));
  }
  out.push({
    id: 'DMG',
    elements: [
      'D8',
      formatCcyymmdd(demographics.birthDate),
      demographics.gender,
    ],
  });
  if (income !== undefined) {
    out.push({ id: 'ICM', elements: [income.frequency, income.amount] });
  }
  for (const a of amounts ?? []) {
    out.push({ id: 'AMT', elements: [a.qualifier, a.amount] });
  }
  if (health !== undefined) {
    out.push({ id: 'HLH', elements: [health.code] });
  }
  for (const l of languages ?? []) {
    out.push({ id: 'LUI', elements: ['LE', l.code, '', l.use] });
  }
  if (incorrect !== undefined) {
    out.push(...renderIncorrect(incorrect));
  }
  if (mailingAddress !== undefined) {
    // Loop 2100C: NM1*31 (postal mailing address) and NM102 `1`, as the
    // guide shows it (HCA-4.12 #168-169); it carries no name.
    out.push(
      { id: 'NM1', elements: ['31', '1'] },
      ...renderAddress(mailingAddress),
    );
  }
  if (employer !== undefined) {
    // Loop 2100D: NM1*36 with NM102 `2`, an organization, then PER*EP with
    // the phone, if there is one (APEX-1.1 p.11).
    out.push({ id: 'NM1', elements: ['36', '2', employer.name] });
    if (employer.phone !== undefined) {
      out.push({ id: 'PER', elements: ['EP', '', 'TE', employer.phone] });
    }
  }
  out.push(...(member.disabilities ?? []).flatMap(renderDisability));
  out.push(...member.coverages.flatMap(renderCoverage));
  if (member.medicarePartD !== undefined) {
    out.push(...renderMedicarePartD(member.medicarePartD));
  }
  return out;
}

/**
 * Loop 2700 (HCA-4.12 #212–239): LS*2700, then one 2710 LX loop per
 * category, each with its 2750 N1*75 and value, then LE*2700.
 */
function renderMedicarePartD(partD: MedicarePartD): Segment[] {
  const out: Segment[] = [
    { id: 'LS', elements: ['2700'] },
    { id: 'LX', elements: ['1'] },
    { id: 'N1', elements: ['75', 'MCARE PRTD IND'] },
    { id: 'REF', elements: ['ZZ', partD.enrolled ? 'Y' : 'N'] },
  ];
  if (partD.date !== undefined) {
    out.push(
      { id: 'LX', elements: ['2'] },
      { id: 'N1', elements: ['75', 'MCARE PRTD DT'] },
      { id: 'DTP', elements: ['007', 'D8', formatCcyymmdd(partD.date)] },
    );
  }
  out.push({ id: 'LE', elements: ['2700'] });
  return out;
}

/** Loop 2200: DSB, with DSB02 left blank, and DTP*360 and DTP*361. */
function renderDisability(disability: Disability): Segment[] {
  const out: Segment[] = [
    { id: 'DSB', elements: [disability.type] },
    {
      id: 'DTP',
      elements: ['360', 'D8', formatCcyymmdd(disability.start)],
    },
  ];
  if (disability.end !== undefined) {
    out.push({
      id: 'DTP',
      elements: ['361', 'D8', formatCcyymmdd(disability.end)],
    });
  }
  return out;
}

/** N3 and N4, for the residence (2100A) or the mailing address (2100C). */
function renderAddress(address: Address): Segment[] {
  return [
    { id: 'N3', elements: [...address.lines] },
    { id: 'N4', elements: [address.city, address.state, address.zip] },
  ];
}

/** Loop 2100B: NM1*70 and, if the previous demographics are given, DMG. */
function renderIncorrect(incorrect: IncorrectMember): Segment[] {
  const { name, ssn, demographics } = incorrect;
  const out: Segment[] = [
    {
      id: 'NM1',
      elements: [
        '70',
        '1',
        name.last,
        name.first,
        name.middle ?? '',
        '',
        name.suffix ?? '',
        ssn === undefined ? '' : '34',
        ssn ?? '',
      ],
    },
  ];
  if (demographics !== undefined) {
    out.push({
      id: 'DMG',
      elements: [
        'D8',
        formatCcyymmdd(demographics.birthDate),
        demographics.gender,
      ],
    });
  }
  return out;
}

function renderCoverage(coverage: Coverage): Segment[] {
  const out: Segment[] = [
    {
      id: 'HD',
      elements: [
        coverage.maintenanceType,
        '',
        coverage.insuranceLine,
        coverage.plan,
        coverage.coverageLevel,
      ],
    },
    { id: 'DTP', elements: ['348', 'D8', formatCcyymmdd(coverage.start)] },
  ];
  if (coverage.end !== undefined) {
    out.push({
      id: 'DTP',
      elements: ['349', 'D8', formatCcyymmdd(coverage.end)],
    });
  }
  if (coverage.signatureDate !== undefined) {
    out.push({
      id: 'DTP',
      elements: ['300', 'D8', formatCcyymmdd(coverage.signatureDate)],
    });
  }
  for (const a of coverage.amounts ?? []) {
    out.push({ id: 'AMT', elements: [a.qualifier, a.amount] });
  }
  if (coverage.familyHsa !== undefined) {
    // Fixed length (HCA-4.12 #208–210): positions 1–5 blank, 6 the flag.
    out.push({
      id: 'REF',
      elements: ['17', `     ${coverage.familyHsa ? 'Y' : 'N'}`],
    });
  }
  const provider = coverage.provider;
  if (provider !== undefined) {
    // One provider, so LX01 is 1 (BCI-1.3 p.19).
    out.push(
      { id: 'LX', elements: ['1'] },
      {
        id: 'NM1',
        elements: [
          'P3',
          provider.entityType,
          provider.name,
          '',
          '',
          '',
          '',
          provider.idQualifier,
          provider.id,
          provider.relationship,
        ],
      },
    );
  }
  // Loop 2320 after loop 2310: COB, its dates, then the insurer in loop 2330
  // (APEX-1.1 p.12).
  for (const o of coverage.otherInsurance ?? []) {
    out.push({
      id: 'COB',
      elements: [o.payerSequence, o.policyNumber ?? '', o.coordination],
    });
    if (o.start !== undefined) {
      out.push({
        id: 'DTP',
        elements: ['344', 'D8', formatCcyymmdd(o.start)],
      });
    }
    if (o.end !== undefined) {
      out.push({ id: 'DTP', elements: ['345', 'D8', formatCcyymmdd(o.end)] });
    }
    if (o.insurer !== undefined) {
      out.push({
        id: 'NM1',
        elements: [o.insurer.entity, '2', o.insurer.name],
      });
    }
  }
  return out;
}
