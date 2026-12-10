// `Transaction834Builder` (RFC 00002, decision 5): a scenario says what
// happens in plain domain terms, and the builder fills in what the profiles
// already know (envelope parties, sponsor, payer, group number, INS08).
// `.build()` returns an `Enrollment834`, never X12 text; render.ts and
// serialize.ts turn it into bytes.
//
// Version 1 has no seeded defaults yet (step 13): every member field the
// profiles don't supply is given by the scenario.
import type { PlainDate } from './dates.ts';
import type { Coverage, Enrollment834, Header, Member } from './model.ts';
import { base } from './profiles/base.ts';
import {
  type ProfileValues,
  type ReceiverProfile,
  type ResolvedProfile,
  resolveProfile,
  type SenderProfile,
} from './profiles/profile.ts';

/** The profiles a builder stacks on `base`. Required: there is no default. */
export interface BuilderProfiles<Sender extends string = string> {
  readonly sender: SenderProfile<Sender>;
  readonly receiver: ReceiverProfile<NoInfer<Sender>>;
  /** Values the scenario pins. They win over every profile. */
  readonly overrides?: Partial<ProfileValues>;
}

/** The file's date, time and BGN header. */
export interface FileInput {
  /** ISA09, GS04 and BGN03. */
  readonly asOf: PlainDate;
  /** `HHMM`: ISA10, GS05 and BGN04. */
  readonly time: string;
  /** BGN02. */
  readonly reference: string;
  /** BGN08: `2` changes only, `4` full file (audit). */
  readonly action: Header['action'];
}

/**
 * A subscriber, without the parts the builder fills in: INS01 is `Y`, INS02
 * is `18` (self), coverages come from `addCoverage()`, and INS08 and REF*1L
 * come from the profiles unless given here.
 */
export type SubscriberInput = Omit<
  Member,
  'subscriber' | 'relationship' | 'coverages'
>;

/** Adds coverage to one member. */
export class MemberBuilder {
  readonly #receiver: ReceiverProfile;
  readonly #coverages: Coverage[] = [];

  /** @internal Made by `Transaction834Builder.addSubscriber()`. */
  constructor(receiver: ReceiverProfile) {
    this.#receiver = receiver;
  }

  /**
   * Adds one coverage: loop 2300, HD plus DTP*348 (and DTP*349 with `end`).
   * Throws if the receiver doesn't offer the line of business or the plan.
   */
  addCoverage(coverage: Coverage): this {
    const receiver = this.#receiver;
    const line = coverage.insuranceLine;
    if (!receiver.lines.value.includes(line)) {
      throw new Error(
        `receiver '${receiver.name}' doesn't offer ${line} (it offers ${receiver.lines.value.join(', ')})`,
      );
    }
    const plan = receiver.plans.find((p) => p.code === coverage.plan);
    if (plan === undefined || plan.line !== line) {
      throw new Error(
        `receiver '${receiver.name}' has no ${line} plan '${coverage.plan}'`,
      );
    }
    this.#coverages.push(coverage);
    return this;
  }

  /** @internal A copy of the coverages, in the order they were added. */
  coverages(): Coverage[] {
    return this.#coverages.map((c) => ({
      maintenanceType: c.maintenanceType,
      insuranceLine: c.insuranceLine,
      plan: c.plan,
      coverageLevel: c.coverageLevel,
      start: c.start,
      ...(c.end === undefined ? {} : { end: c.end }),
    }));
  }
}

/** Builds one 834 transaction as an `Enrollment834`. */
export class Transaction834Builder<Sender extends string = string> {
  readonly #profile: ResolvedProfile;
  readonly #receiver: ReceiverProfile;
  #file: FileInput | undefined;
  readonly #members: { input: SubscriberInput; builder: MemberBuilder }[] = [];

  /** Stacks the profiles. Throws if the receiver belongs to another sender. */
  constructor(profiles: BuilderProfiles<Sender>) {
    this.#profile = resolveProfile({ base, ...profiles });
    this.#receiver = profiles.receiver;
  }

  /** The resolved profile values and where each came from. */
  get profile(): ResolvedProfile {
    return this.#profile;
  }

  /**
   * Sets the file's date, time and header: BGN, plus ISA09–10 and GS04–05.
   * Required before `build()`.
   */
  file(input: FileInput): this {
    this.#file = input;
    return this;
  }

  /**
   * Adds a subscriber: loop 2000 (INS*Y*18, REF*0F, REF*1L) and loop 2100A
   * (NM1*IL, N3, N4, DMG). `coverages` adds its loop 2300s.
   */
  addSubscriber(
    input: SubscriberInput,
    coverages?: (member: MemberBuilder) => unknown,
  ): this {
    const builder = new MemberBuilder(this.#receiver);
    coverages?.(builder);
    this.#members.push({ input, builder });
    return this;
  }

  /**
   * Returns the model. Each call returns new objects, so a built model can't
   * change later. Throws if `file()` wasn't called or there is no member.
   */
  build(): Enrollment834 {
    const file = this.#file;
    if (file === undefined) {
      throw new Error('call file() before build()');
    }
    if (this.#members.length === 0) {
      throw new Error('an 834 needs at least one member');
    }
    const v = this.#profile.values;
    return {
      asOf: file.asOf,
      time: file.time,
      interchange: {
        senderQualifier: v.senderQualifier,
        senderId: v.senderId,
        receiverQualifier: v.receiverQualifier,
        receiverId: v.receiverId,
        usage: v.usage,
        groupSenderCode: v.groupSenderCode,
        groupReceiverCode: v.groupReceiverCode,
      },
      header: { purpose: '00', reference: file.reference, action: file.action },
      sponsor: {
        name: v.sponsorName,
        idQualifier: v.sponsorIdQualifier,
        id: v.sponsorId,
      },
      payer: {
        name: v.payerName,
        idQualifier: v.payerIdQualifier,
        id: v.payerId,
      },
      members: this.#members.map(({ input, builder }) =>
        subscriber(input, builder.coverages(), v),
      ),
    };
  }
}

function subscriber(
  input: SubscriberInput,
  coverages: Coverage[],
  v: ProfileValues,
): Member {
  return {
    subscriber: true,
    relationship: '18',
    maintenanceType: input.maintenanceType,
    maintenanceReason: input.maintenanceReason,
    benefitStatus: input.benefitStatus,
    employmentStatus: input.employmentStatus ?? v.employmentStatus,
    subscriberId: input.subscriberId,
    groupNumber: input.groupNumber ?? v.groupNumber,
    name: { ...input.name },
    ...(input.ssn === undefined ? {} : { ssn: input.ssn }),
    ...(input.address === undefined
      ? {}
      : { address: { ...input.address, lines: input.address.lines } }),
    demographics: { ...input.demographics },
    coverages,
  };
}
