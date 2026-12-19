// `Transaction834Builder` (RFC 00002, decision 5): a scenario says what
// happens in plain domain terms, and the builder fills in what the profiles
// already know (envelope parties, sponsor, payer, group number, INS08).
// `.build()` returns an `Enrollment834`, never X12 text; render.ts and
// serialize.ts turn it into bytes.
//
// Dependents (`addDependent()`) follow the subscriber added before them, in
// file order, and repeat its REF*0F and REF*1L (HCA-4.12 #81, #85).
//
// Member fields that neither the scenario nor the profiles give get seeded,
// synthetic defaults (identity.ts). Each field path has its own random stream,
// `rng(seed, 'member[0].dmg.birthDate')`, so giving or adding one field leaves
// every other generated value unchanged.
//
// `.build()` then runs the business rules (rules.ts) that apply to the sender
// and throws a `RuleViolationError` if the model breaks one.
import {
  addDays,
  addMonths,
  compare,
  daysBetween,
  formatCcyymmdd,
  type PlainDate,
} from './dates.ts';
import {
  address,
  foldToAscii,
  isPrintableAscii,
  lastName,
  nameMaxLengths,
  personName,
  ssn,
} from './identity.ts';
import type {
  Address,
  Broker,
  BrokerAccount,
  Communication,
  Contact,
  Coverage,
  CoverageAmount,
  Demographics,
  Disability,
  Enrollment834,
  Header,
  HealthInformation,
  Income,
  IncorrectMember,
  InsuranceLine,
  MedicarePartD,
  MedicarePlan,
  Member,
  MemberAmount,
  MemberEmployer,
  MemberLanguage,
  OtherInsurance,
  PersonName,
} from './model.ts';
import { base } from './profiles/base.ts';
import {
  type ProfileValues,
  policyNumberFor,
  type ReceiverProfile,
  type ResolvedProfile,
  resolveProfile,
  type SenderProfile,
} from './profiles/profile.ts';
import { type Rng, rng } from './rng.ts';
import { checkRules } from './rules.ts';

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

/** Options for a builder. */
export interface BuilderOptions {
  /** The seed for every generated default. Default `0`. */
  readonly seed?: number;
}

/**
 * A subscriber, without the parts the builder fills in: INS01 is `Y`, INS02
 * is `18` (self), coverages come from `addCoverage()`, and INS08 and REF*1L
 * come from the profiles unless given here. The INS03–05 codes say what
 * happens, so they're required; everything else has a seeded default.
 */
export interface SubscriberInput
  extends Pick<
    Member,
    'maintenanceType' | 'maintenanceReason' | 'benefitStatus'
  > {
  /** INS08. Default: the profiles' `employmentStatus`. */
  readonly employmentStatus?: string;
  /** INS10: whether the subscriber is disabled. Default: left out. */
  readonly disabled?: boolean;
  /** INS12, with INS11 `D8`: the date the subscriber died. Default: none. */
  readonly deathDate?: PlainDate;
  /** INS06: the Medicare plan code (HCA-4.12 #73). Default: left out. */
  readonly medicarePlan?: MedicarePlan;
  /** REF*F6: the Medicare claim number (HCA-4.12 #94–95). Default: none. */
  readonly medicareClaimNumber?: string;
  /** DTP*338: when Medicare Part A/B starts (HCA-4.12 #110). Default: none. */
  readonly medicareStart?: PlainDate;
  /** DTP*286: the date the subscriber retires (HCA-4.12 #110). Default: none. */
  readonly retirementDate?: PlainDate;
  /** Loop 2700: Medicare Part D (HCA-4.12 #212–239). Default: none. */
  readonly medicarePartD?: MedicarePartD;
  /** REF*0F. Default: the SSN, or a generated one if `ssn` is `null`. */
  readonly subscriberId?: string;
  /** REF*1L. Default: the profiles' `groupNumber`. */
  readonly groupNumber?: string;
  /**
   * NM103–105 and NM107, used as given. Default: a generated `TEST`-marked
   * name.
   */
  readonly name?: PersonName;
  /** NM109. Default: a generated 9xx SSN; `null` leaves NM108–109 out. */
  readonly ssn?: string | null;
  /** PER: phones and email (WAHBE-2025 pp.33–34). Default: left out. */
  readonly contact?: Contact;
  /** N3 and N4. Default: a generated WA address; `null` leaves them out. */
  readonly address?: Address | null;
  /** DMG. Each field given is kept; the rest are generated. */
  readonly demographics?: Partial<Demographics>;
  /** ICM: the monthly income (IHCP-6.8 p.18). Default: left out. */
  readonly income?: Income;
  /**
   * AMT: the POWER account contribution and outstanding debt, at most one
   * of each (IHCP-6.8 pp.18–19). Default: none.
   */
  readonly amounts?: readonly MemberAmount[];
  /** HLH: tobacco use (WAHBE-2025 p.34). Default: left out. */
  readonly health?: HealthInformation;
  /**
   * LUI: the languages the subscriber writes and speaks, each use at most
   * once per language (WAHBE-2025 pp.34–35). Default: none.
   */
  readonly languages?: readonly MemberLanguage[];
  /** Loop 2100B: what the subscriber was known as before a change. */
  readonly incorrect?: IncorrectInput;
  /**
   * Loop 2100C: where mail goes, when it differs from `address`
   * (HCA-4.12 #167–178). Default: none.
   */
  readonly mailingAddress?: Address;
  /**
   * Loop 2100D: the subscriber's employer, its name and phone
   * (APEX-1.1 p.11). Default: left out.
   */
  readonly employer?: MemberEmployer;
  /** Loop 2200, one each (HCA-4.12 #180–187). Default: none. */
  readonly disabilities?: readonly Disability[];
}

/** INS02 for a dependent (HCA-4.12 #69). */
export type DependentRelationship =
  /** Spouse. */
  | '01'
  /** Child. */
  | '19'
  /** Foster child. */
  | '10'
  /** Domestic partner. */
  | '53';

/**
 * A dependent, without the parts the builder fills in: INS01 is `N`, REF*0F
 * is the subscriber's, and coverages come from `addCoverage()`. INS02 and
 * the INS03–05 codes say what happens, so they're required; everything else
 * has a default. A dependent carries no INS08.
 */
export interface DependentInput
  extends Pick<
    Member,
    'maintenanceType' | 'maintenanceReason' | 'benefitStatus'
  > {
  /** INS02: `01` spouse, `19` child, `10` foster child, `53` partner. */
  readonly relationship: DependentRelationship;
  /** INS10: whether the dependent is disabled. Default: left out. */
  readonly disabled?: boolean;
  /** INS12, with INS11 `D8`: the date the dependent died. Default: none. */
  readonly deathDate?: PlainDate;
  /** INS06: the Medicare plan code (HCA-4.12 #73). Default: left out. */
  readonly medicarePlan?: MedicarePlan;
  /** REF*F6: the Medicare claim number (HCA-4.12 #94–95). Default: none. */
  readonly medicareClaimNumber?: string;
  /** DTP*338: when Medicare Part A/B starts (HCA-4.12 #110). Default: none. */
  readonly medicareStart?: PlainDate;
  /** Loop 2700: Medicare Part D (HCA-4.12 #212–239). Default: none. */
  readonly medicarePartD?: MedicarePartD;
  /** REF*1L. Default: the subscriber's. */
  readonly groupNumber?: string;
  /**
   * NM103–105 and NM107, used as given. Default: a generated `TEST`-marked
   * first name, middle initial and suffix, with the subscriber's last name.
   */
  readonly name?: PersonName;
  /** NM109. Default: a generated 9xx SSN; `null` leaves NM108–109 out. */
  readonly ssn?: string | null;
  /** N3 and N4. Default: the subscriber's address; `null` leaves them out. */
  readonly address?: Address | null;
  /**
   * DMG. Each field given is kept; the rest are generated. A spouse or
   * partner is 22 to 64 on `asOf`; a child or foster child is 0 to 25, and
   * at least 16 years younger than the subscriber.
   */
  readonly demographics?: Partial<Demographics>;
  /** Loop 2100B: what the dependent was known as before a change. */
  readonly incorrect?: IncorrectInput;
  /**
   * Loop 2100C: where mail goes, when it differs from `address`
   * (HCA-4.12 #167–178). Default: the subscriber's; `null` leaves it out.
   */
  readonly mailingAddress?: Address | null;
  /** Loop 2200, one each (HCA-4.12 #180–187). Default: none. */
  readonly disabilities?: readonly Disability[];
}

/**
 * Loop 2100B as a scenario gives it: the member's previous name and, if they
 * changed too, SSN and demographics. Use it with INS03 `001` (change).
 */
export interface IncorrectInput {
  /**
   * NM103–105 and NM107 before the change. Each field given is kept; the
   * rest are the member's current ones. Default: the current first name,
   * middle name and suffix with a generated last name that differs from the
   * current one.
   */
  readonly name?: Partial<PersonName>;
  /** NM109 before the change. Default: left out. */
  readonly ssn?: string;
  /**
   * DMG before the change. Each field given is kept; the rest are the
   * member's current ones. Default: left out.
   */
  readonly demographics?: Partial<Demographics>;
}

/**
 * A coverage as a scenario gives it. HD03 and HD04 can be left out: the
 * receiver's profile fills them in (`MemberBuilder.addCoverage()`).
 */
export interface CoverageInput
  extends Omit<Coverage, 'insuranceLine' | 'plan'> {
  /** HD03. Default: the receiver's line, if it offers only one. */
  readonly insuranceLine?: InsuranceLine;
  /** HD04. Default: the receiver's first plan under the line. */
  readonly plan?: string;
}

/** Thrown when a receiver doesn't offer a coverage's line or plan. */
export class CoverageRefusedError extends Error {
  /** The receiver profile's name. */
  readonly receiver: string;

  constructor(receiver: string, message: string) {
    super(message);
    this.name = 'CoverageRefusedError';
    this.receiver = receiver;
  }
}

/** Adds coverage to one member. */
export class MemberBuilder {
  readonly #receiver: ReceiverProfile;
  readonly #medicarePlan: MedicarePlan | undefined;
  readonly #coverages: Coverage[] = [];

  /** @internal Made by `Transaction834Builder.addSubscriber()`. */
  constructor(receiver: ReceiverProfile, medicarePlan?: MedicarePlan) {
    this.#receiver = receiver;
    this.#medicarePlan = medicarePlan;
  }

  /**
   * Adds one coverage: loop 2300, HD plus DTP*348 (and DTP*349 with `end`),
   * its loop 2310 if it has a `provider`, and a loop 2320 for each
   * `otherInsurance`.
   *
   * `insuranceLine` (HD03) defaults to the receiver's line, if it offers only
   * one; `plan` (HD04) defaults to the receiver's first plan under that line.
   * A scenario that leaves both out is carrier-neutral: it builds for any
   * receiver of its sender (`Scenario.build(seed, receiver)`).
   *
   * Throws a `CoverageRefusedError` if the receiver doesn't offer the line of
   * business or the plan, if `insuranceLine` is left out and the receiver
   * offers several lines, or if the plan is for Medicare members only and
   * the member has no INS06 (`medicarePlan`). Throws an `Error` if the
   * provider's name or ID, or another insurance's policy number or insurer
   * name, has a character with no ASCII form, if there are more than five
   * other insurances, or if one ends before it begins.
   */
  addCoverage(input: CoverageInput): this {
    const receiver = this.#receiver;
    const offered = receiver.lines.value;
    const line = input.insuranceLine ?? onlyLine(receiver);
    if (!offered.includes(line)) {
      throw new CoverageRefusedError(
        receiver.name,
        `receiver '${receiver.name}' doesn't offer ${line} (it offers ${offered.join(', ')})`,
      );
    }
    const code =
      input.plan ?? receiver.plans.find((p) => p.line === line)?.code;
    const plan = receiver.plans.find((p) => p.code === code);
    if (code === undefined || plan === undefined || plan.line !== line) {
      throw new CoverageRefusedError(
        receiver.name,
        `receiver '${receiver.name}' has no ${line} plan${code === undefined ? '' : ` '${code}'`}`,
      );
    }
    if (plan.medicare === true && this.#medicarePlan === undefined) {
      throw new CoverageRefusedError(
        receiver.name,
        `receiver '${receiver.name}' plan '${code}' is for Medicare members; the member has no INS06`,
      );
    }
    const { amounts, provider, otherInsurance, ...rest } = input;
    const at = `coverages[${this.#coverages.length}].provider`;
    this.#coverages.push({
      ...rest,
      insuranceLine: line,
      plan: code,
      ...(amounts === undefined || amounts.length === 0
        ? {}
        : { amounts: checkAmounts(amounts) }),
      ...(provider === undefined
        ? {}
        : {
            provider: {
              ...provider,
              name: cleanText(provider.name, `${at}.name (NM103)`),
              id: cleanText(provider.id, `${at}.id (NM109)`),
            },
          }),
      ...(otherInsurance === undefined || otherInsurance.length === 0
        ? {}
        : {
            otherInsurance: checkOtherInsurance(
              otherInsurance,
              `coverages[${this.#coverages.length}].otherInsurance`,
            ),
          }),
    });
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
      ...(c.signatureDate === undefined
        ? {}
        : { signatureDate: c.signatureDate }),
      ...(c.familyHsa === undefined ? {} : { familyHsa: c.familyHsa }),
      ...(c.amounts === undefined ? {} : { amounts: c.amounts }),
      ...(c.provider === undefined ? {} : { provider: c.provider }),
      ...(c.otherInsurance === undefined
        ? {}
        : { otherInsurance: c.otherInsurance }),
    }));
  }
}

/** A broker's account with its numbers cleaned; `at` names it in errors. */
function cleanAccount(input: BrokerAccount, at: string): BrokerAccount {
  return {
    number: cleanText(input.number, `${at}.number (ACT01)`),
    ...(input.secondNumber === undefined
      ? {}
      : {
          secondNumber: cleanText(
            input.secondNumber,
            `${at}.secondNumber (ACT06)`,
          ),
        }),
  };
}

/** Builds one 834 transaction as an `Enrollment834`. */
export class Transaction834Builder<Sender extends string = string> {
  readonly #profile: ResolvedProfile;
  readonly #receiver: ReceiverProfile;
  readonly #sender: string;
  readonly #seed: number;
  #file: FileInput | undefined;
  readonly #brokers: Broker[] = [];
  readonly #members: MemberEntry[] = [];

  /**
   * Stacks the profiles. Throws if the receiver belongs to another sender, or
   * if the seed isn't an integer from 0 to 2^32 - 1.
   */
  constructor(profiles: BuilderProfiles<Sender>, options: BuilderOptions = {}) {
    this.#profile = resolveProfile({ base, ...profiles });
    this.#receiver = profiles.receiver;
    this.#sender = profiles.sender.name;
    this.#seed = options.seed ?? 0;
    // rng() validates the seed; fail here rather than inside build().
    rng(this.#seed, '');
  }

  /** The seed for generated defaults. */
  get seed(): number {
    return this.#seed;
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
   * Adds a broker: a loop 1000C (N1*BO) after the payer, in the order added,
   * with its loop 1100C (ACT) if it has an account (BCI-1.3 p.9).
   * Throws if the name, ID or an account number has a character with no
   * ASCII form, or if a
   * second broker has the same N103: WAHBE sends at most one agency (`FI`)
   * and one person (`94`) (WAHBE-2025 pp.30–31).
   */
  addBroker(input: Broker): this {
    const i = this.#brokers.length;
    if (this.#brokers.some((b) => b.idQualifier === input.idQualifier)) {
      throw new Error(
        `brokers[${i}].idQualifier (N103) repeats "${input.idQualifier}": send at most one agency (FI) and one person (94)`,
      );
    }
    this.#brokers.push({
      name: cleanText(input.name, `brokers[${i}].name (N102)`),
      idQualifier: input.idQualifier,
      id: cleanText(input.id, `brokers[${i}].id (N104)`),
      ...(input.account === undefined
        ? {}
        : { account: cleanAccount(input.account, `brokers[${i}].account`) }),
    });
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
    const builder = new MemberBuilder(this.#receiver, input.medicarePlan);
    coverages?.(builder);
    this.#members.push({ kind: 'subscriber', input, builder });
    return this;
  }

  /**
   * Adds a dependent of the subscriber added last: loop 2000 (INS*N, REF*0F,
   * REF*1L) and loop 2100A (NM1*IL, N3, N4, DMG). `coverages` adds its loop
   * 2300s. Throws if no subscriber was added yet.
   */
  addDependent(
    input: DependentInput,
    coverages?: (member: MemberBuilder) => unknown,
  ): this {
    if (!this.#members.some((m) => m.kind === 'subscriber')) {
      throw new Error('add a subscriber before its dependents');
    }
    const builder = new MemberBuilder(this.#receiver, input.medicarePlan);
    coverages?.(builder);
    this.#members.push({ kind: 'dependent', input, builder });
    return this;
  }

  /**
   * Returns the model. Each call returns new objects, so a built model can't
   * change later. Throws if `file()` wasn't called or there is no member,
   * and throws a `RuleViolationError` if the model breaks a business rule
   * for this sender (rules.ts).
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
    const policyNumber = policyNumberFor(v.masterPolicyNumber, file.action);
    const model: Enrollment834 = {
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
      header: {
        purpose: '00',
        reference: file.reference,
        action: file.action,
        ...(policyNumber === undefined ? {} : { policyNumber }),
      },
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
      ...(this.#brokers.length === 0
        ? {}
        : { brokers: this.#brokers.map((b) => ({ ...b })) }),
      members: members(this.#members, v, this.#seed, file.asOf),
    };
    checkRules(model, this.#sender);
    return model;
  }
}

type MemberEntry =
  | {
      readonly kind: 'subscriber';
      readonly input: SubscriberInput;
      readonly builder: MemberBuilder;
    }
  | {
      readonly kind: 'dependent';
      readonly input: DependentInput;
      readonly builder: MemberBuilder;
    };

/** Builds every member in file order; each dependent follows its subscriber. */
function members(
  entries: readonly MemberEntry[],
  v: ProfileValues,
  seed: number,
  asOf: PlainDate,
): Member[] {
  const out: Member[] = [];
  let household: Member | undefined;
  entries.forEach((entry, i) => {
    const g: Generation = { seed, path: `member[${i}]`, asOf };
    const coverages = entry.builder.coverages();
    if (entry.kind === 'subscriber') {
      household = subscriber(entry.input, coverages, v, g);
      out.push(household);
    } else if (household !== undefined) {
      out.push(dependent(entry.input, coverages, household, g));
    }
  });
  return out;
}

interface Generation {
  readonly seed: number;
  /** The member's path, for example `member[0]`. */
  readonly path: string;
  readonly asOf: PlainDate;
}

/** The receiver's line of business, if it offers only one. */
function onlyLine(receiver: ReceiverProfile): InsuranceLine {
  const [line, ...more] = receiver.lines.value;
  if (line === undefined || more.length > 0) {
    throw new CoverageRefusedError(
      receiver.name,
      `receiver '${receiver.name}' offers ${receiver.lines.value.join(', ') || 'no line'}; give insuranceLine`,
    );
  }
  return line;
}

function subscriber(
  input: SubscriberInput,
  coverages: Coverage[],
  v: ProfileValues,
  g: Generation,
): Member {
  const stream = (field: string) => rng(g.seed, `${g.path}.${field}`);
  const memberSsn = input.ssn === undefined ? ssn(stream('ssn')) : input.ssn;
  const memberAddress =
    input.address === undefined
      ? address({
          street: stream('address.street'),
          place: stream('address.place'),
        })
      : input.address === null
        ? null
        : cleanAddress(input.address, 'address');
  const dmg = input.demographics ?? {};
  return withIncorrect(input.incorrect, stream, {
    subscriber: true,
    relationship: '18',
    maintenanceType: input.maintenanceType,
    maintenanceReason: input.maintenanceReason,
    benefitStatus: input.benefitStatus,
    ...(input.medicarePlan === undefined
      ? {}
      : { medicarePlan: input.medicarePlan }),
    employmentStatus: input.employmentStatus ?? v.employmentStatus,
    ...(input.disabled === undefined ? {} : { disabled: input.disabled }),
    ...(input.deathDate === undefined ? {} : { deathDate: input.deathDate }),
    subscriberId:
      input.subscriberId ?? memberSsn ?? ssn(stream('subscriberId')),
    groupNumber: input.groupNumber ?? v.groupNumber,
    ...(input.medicareClaimNumber === undefined
      ? {}
      : { medicareClaimNumber: input.medicareClaimNumber }),
    ...(input.retirementDate === undefined
      ? {}
      : { retirementDate: input.retirementDate }),
    ...(input.medicareStart === undefined
      ? {}
      : { medicareStart: input.medicareStart }),
    name:
      input.name === undefined
        ? personName({
            first: stream('name.first'),
            middle: stream('name.middle'),
            last: stream('name.last'),
            suffix: stream('name.suffix'),
            length: stream('name.length'),
          })
        : cleanName(input.name, 'name'),
    ...(memberSsn === null ? {} : { ssn: memberSsn }),
    ...(input.contact === undefined
      ? {}
      : { contact: cleanContact(input.contact) }),
    ...(memberAddress === null
      ? {}
      : { address: { ...memberAddress, lines: memberAddress.lines } }),
    demographics: {
      birthDate:
        dmg.birthDate ?? adultBirthDate(stream('dmg.birthDate'), g.asOf),
      gender: dmg.gender ?? stream('dmg.gender').pick(GENDERS),
    },
    ...(input.income === undefined
      ? {}
      : { income: checkIncome(input.income) }),
    ...(input.amounts === undefined || input.amounts.length === 0
      ? {}
      : { amounts: checkAmounts(input.amounts) }),
    ...(input.health === undefined
      ? {}
      : { health: { code: input.health.code } }),
    ...(input.languages === undefined || input.languages.length === 0
      ? {}
      : { languages: checkLanguages(input.languages) }),
    ...(input.mailingAddress === undefined
      ? {}
      : {
          mailingAddress: cleanAddress(input.mailingAddress, 'mailingAddress'),
        }),
    ...(input.employer === undefined
      ? {}
      : { employer: cleanEmployer(input.employer) }),
    ...copyDisabilities(input.disabilities),
    coverages,
    ...copyMedicarePartD(input.medicarePartD),
  });
}

function dependent(
  input: DependentInput,
  coverages: Coverage[],
  head: Member,
  g: Generation,
): Member {
  const stream = (field: string) => rng(g.seed, `${g.path}.${field}`);
  const memberSsn = input.ssn === undefined ? ssn(stream('ssn')) : input.ssn;
  const memberAddress =
    input.address === undefined
      ? head.address
      : input.address === null
        ? undefined
        : cleanAddress(input.address, 'address');
  const mailing =
    input.mailingAddress === undefined
      ? head.mailingAddress
      : input.mailingAddress === null
        ? undefined
        : cleanAddress(input.mailingAddress, 'mailingAddress');
  const dmg = input.demographics ?? {};
  const child = input.relationship === '19' || input.relationship === '10';
  const generated = personName({
    first: stream('name.first'),
    middle: stream('name.middle'),
    last: stream('name.last'),
    suffix: stream('name.suffix'),
    length: stream('name.length'),
  });
  return withIncorrect(input.incorrect, stream, {
    subscriber: false,
    relationship: input.relationship,
    maintenanceType: input.maintenanceType,
    maintenanceReason: input.maintenanceReason,
    benefitStatus: input.benefitStatus,
    ...(input.medicarePlan === undefined
      ? {}
      : { medicarePlan: input.medicarePlan }),
    ...(input.disabled === undefined ? {} : { disabled: input.disabled }),
    ...(input.deathDate === undefined ? {} : { deathDate: input.deathDate }),
    subscriberId: head.subscriberId,
    ...(head.groupNumber === undefined && input.groupNumber === undefined
      ? {}
      : { groupNumber: input.groupNumber ?? head.groupNumber }),
    ...(input.medicareClaimNumber === undefined
      ? {}
      : { medicareClaimNumber: input.medicareClaimNumber }),
    ...(input.medicareStart === undefined
      ? {}
      : { medicareStart: input.medicareStart }),
    name:
      input.name === undefined
        ? {
            last: head.name.last,
            first: generated.first,
            ...(generated.middle === undefined
              ? {}
              : { middle: generated.middle }),
            ...(generated.suffix === undefined
              ? {}
              : { suffix: generated.suffix }),
          }
        : cleanName(input.name, 'name'),
    ...(memberSsn === null ? {} : { ssn: memberSsn }),
    ...(memberAddress === undefined
      ? {}
      : { address: { ...memberAddress, lines: memberAddress.lines } }),
    demographics: {
      birthDate:
        dmg.birthDate ??
        (child
          ? childBirthDate(
              stream('dmg.birthDate'),
              g.asOf,
              head.demographics.birthDate,
            )
          : adultBirthDate(stream('dmg.birthDate'), g.asOf)),
      gender: dmg.gender ?? stream('dmg.gender').pick(GENDERS),
    },
    ...(mailing === undefined ? {} : { mailingAddress: copyAddress(mailing) }),
    ...copyDisabilities(input.disabilities),
    coverages,
    ...copyMedicarePartD(input.medicarePartD),
  });
}

/** Loop 2700 as given, copied so the model doesn't share the input's. */
function copyMedicarePartD(partD: MedicarePartD | undefined): {
  medicarePartD?: MedicarePartD;
} {
  return partD === undefined ? {} : { medicarePartD: { ...partD } };
}

/** Loop 2200 as given, copied so the model doesn't share the input's. */
function copyDisabilities(
  disabilities: readonly Disability[] | undefined,
): Pick<Member, 'disabilities'> {
  return disabilities === undefined
    ? {}
    : { disabilities: disabilities.map((d) => ({ ...d })) };
}

/** A copy of an address, so the model doesn't share the input's object. */
function copyAddress(a: Address): Address {
  return { ...a, lines: a.lines };
}

/**
 * Adds loop 2100B to a built member, placed before its 2100C, 2100D, 2200 and coverages
 * so the model's keys follow file order. Fields the input leaves out are the
 * member's current ones; a left-out name gets a generated, different last
 * name.
 */
function withIncorrect(
  input: IncorrectInput | undefined,
  stream: (field: string) => Rng,
  member: Member,
): Member {
  if (input === undefined) return member;
  const { mailingAddress, employer, disabilities, coverages, ...rest } = member;
  const current = member.name;
  const given = cleanName(input.name ?? {}, 'incorrect.name');
  const last =
    input.name === undefined
      ? differentLastName(stream, current.last)
      : (given.last ?? current.last);
  const middle = given.middle ?? current.middle;
  const suffix = given.suffix ?? current.suffix;
  const name: PersonName = {
    last,
    first: given.first ?? current.first,
    ...(middle === undefined ? {} : { middle }),
    ...(suffix === undefined ? {} : { suffix }),
  };
  const incorrect: IncorrectMember = {
    name,
    ...(input.ssn === undefined ? {} : { ssn: input.ssn }),
    ...(input.demographics === undefined
      ? {}
      : {
          demographics: {
            birthDate:
              input.demographics.birthDate ?? member.demographics.birthDate,
            gender: input.demographics.gender ?? member.demographics.gender,
          },
        }),
  };
  return {
    ...rest,
    incorrect,
    ...(mailingAddress === undefined ? {} : { mailingAddress }),
    ...(employer === undefined ? {} : { employer }),
    ...(disabilities === undefined ? {} : { disabilities }),
    coverages,
  };
}

const NAME_ELEMENTS = {
  last: 'NM103',
  first: 'NM104',
  middle: 'NM105',
  suffix: 'NM107',
} as const satisfies Record<keyof PersonName, string>;

/**
 * A copy of `name` with each part folded to ASCII (`foldToAscii`). A part that
 * still has a character outside printable ASCII, or is longer than its element
 * allows (`nameMaxLengths`), throws a `RangeError` that names the input field
 * and the element.
 */
function cleanName<T extends Partial<PersonName>>(name: T, field: string): T {
  const clean: Partial<Record<keyof PersonName, string>> = {};
  for (const part of ['last', 'first', 'middle', 'suffix'] as const) {
    const given = name[part];
    if (given === undefined) continue;
    const label = `${field}.${part} (${NAME_ELEMENTS[part]})`;
    const value = cleanText(given, label);
    const max = nameMaxLengths[part];
    if (value.length > max) {
      throw new RangeError(
        `${label} can be at most ${max} characters, got ${value.length}: '${value}'`,
      );
    }
    clean[part] = value;
  }
  return { ...name, ...clean };
}

/**
 * A copy of `a` with every field folded to ASCII, as `cleanName` does. Throws
 * a `RangeError` naming the field and element if one can't be.
 */
function cleanAddress(a: Address, field: string): Address {
  const [first, second] = a.lines;
  const line1 = cleanText(first, `${field}.lines[0] (N301)`);
  return {
    lines:
      second === undefined
        ? [line1]
        : [line1, cleanText(second, `${field}.lines[1] (N302)`)],
    city: cleanText(a.city, `${field}.city (N401)`),
    state: cleanText(a.state, `${field}.state (N402)`),
    zip: cleanText(a.zip, `${field}.zip (N403)`),
  };
}

/** Dollars, as ICM02 and AMT02 carry them: `1850` or `1850.50`. */
const dollars = /^\d{1,10}(\.\d{1,2})?$/;

/** A copy of an ICM income; throws unless ICM02 is a dollar amount. */
function checkIncome(income: Income): Income {
  if (!dollars.test(income.amount)) {
    throw new Error(
      `income.amount (ICM02) must be dollars, such as 1850 or 1850.50, not "${income.amount}"`,
    );
  }
  return { frequency: income.frequency, amount: income.amount };
}

/**
 * A copy of the AMT amounts, in loop 2100A or 2300; throws on a repeated
 * qualifier or an AMT02 that isn't a dollar amount.
 */
function checkAmounts<A extends MemberAmount | CoverageAmount>(
  amounts: readonly A[],
): readonly A[] {
  const seen = new Set<string>();
  return amounts.map((a, i) => {
    if (seen.has(a.qualifier)) {
      throw new Error(
        `amounts[${i}].qualifier (AMT01) repeats "${a.qualifier}": send each at most once`,
      );
    }
    seen.add(a.qualifier);
    if (!dollars.test(a.amount)) {
      throw new Error(
        `amounts[${i}].amount (AMT02) must be dollars, such as 20 or 20.50, not "${a.amount}"`,
      );
    }
    return { ...a };
  });
}

/**
 * A copy of a coverage's other insurances (loop 2320, at most five), with
 * their text cleaned; `at` names them in errors.
 */
function checkOtherInsurance(
  list: readonly OtherInsurance[],
  at: string,
): readonly OtherInsurance[] {
  if (list.length > 5) {
    throw new Error(
      `${at} has ${list.length} entries: loop 2320 repeats at most 5 times`,
    );
  }
  return list.map((o, i) => {
    const here = `${at}[${i}]`;
    if (
      o.start !== undefined &&
      o.end !== undefined &&
      compare(o.end, o.start) < 0
    ) {
      throw new Error(`${here}.end (DTP*345) is before its start (DTP*344)`);
    }
    return {
      ...o,
      ...(o.policyNumber === undefined
        ? {}
        : {
            policyNumber: cleanText(
              o.policyNumber,
              `${here}.policyNumber (COB02)`,
            ),
          }),
      ...(o.insurer === undefined
        ? {}
        : {
            insurer: {
              ...o.insurer,
              name: cleanText(o.insurer.name, `${here}.insurer.name (NM103)`),
            },
          }),
    };
  });
}

/** A copy of the LUI languages, each an ISO 639 code, each pair once. */
function checkLanguages(
  languages: readonly MemberLanguage[],
): readonly MemberLanguage[] {
  const seen = new Set<string>();
  return languages.map((l, i) => {
    if (!/^[a-z]{3}$/.test(l.code)) {
      throw new Error(
        `languages[${i}].code (LUI02) must be an ISO 639 code of three lowercase letters, such as eng, not "${l.code}"`,
      );
    }
    const key = `${l.code}*${l.use}`;
    if (seen.has(key)) {
      throw new Error(
        `languages[${i}] repeats "${l.code}" with LUI04 "${l.use}": send each at most once`,
      );
    }
    seen.add(key);
    return { code: l.code, use: l.use };
  });
}

/** A copy of a PER contact, each number folded to ASCII. */
function cleanContact(contact: Contact): Contact {
  return contact.map((c, i) => ({
    type: c.type,
    number: cleanText(c.number, `contact[${i}].number (PER0${4 + 2 * i})`),
  })) as readonly Communication[] as Contact;
}

/**
 * A copy of a 2100D employer with its name and phone folded to ASCII, as
 * `cleanName` does. Throws a `RangeError` if one can't be, or if the name is
 * longer than NM103 allows.
 */
function cleanEmployer(employer: MemberEmployer): MemberEmployer {
  const name = cleanText(employer.name, 'employer.name (NM103)');
  if (name.length > nameMaxLengths.last) {
    throw new RangeError(
      `employer.name (NM103) can be at most ${nameMaxLengths.last} characters, got ${name.length}: '${name}'`,
    );
  }
  return {
    name,
    ...(employer.phone === undefined
      ? {}
      : { phone: cleanText(employer.phone, 'employer.phone (PER04)') }),
  };
}

/** `value` folded to ASCII; throws if a character has no ASCII form. */
function cleanText(value: string, label: string): string {
  const folded = foldToAscii(value);
  if (!isPrintableAscii(folded)) {
    const bad = [...folded].find((c) => !isPrintableAscii(c));
    throw new RangeError(
      `${label} has '${bad}', which has no ASCII form: '${value}'`,
    );
  }
  return folded;
}

/** A generated last name that isn't `current`. */
function differentLastName(
  stream: (field: string) => Rng,
  current: string,
): string {
  const r = stream('incorrect.name.last');
  for (;;) {
    const last = lastName(r);
    if (last !== current) return last;
  }
}

const GENDERS = ['F', 'M'] as const;

/** A birth date for someone aged 22 to 64 on `asOf`. */
function adultBirthDate(r: Rng, asOf: PlainDate): PlainDate {
  const age = r.int(22, 64);
  return addDays(addMonths(asOf, -12 * age), -r.int(0, 364));
}

/**
 * A birth date for a child aged 0 to 25 on `asOf`, born at least 16 years
 * after `parent` (RFC 00002, decision 5: a child is younger than the
 * subscriber). Never after `asOf`.
 */
function childBirthDate(r: Rng, asOf: PlainDate, parent: PlainDate): PlainDate {
  const earliest = addMonths(parent, 12 * 16);
  const oldest = addMonths(asOf, -12 * 26);
  const from = compare(earliest, oldest) > 0 ? earliest : addDays(oldest, 1);
  const span = daysBetween(from, asOf);
  if (span < 0) {
    throw new Error(
      `can't generate a child: the subscriber is under 16 on ${formatCcyymmdd(asOf)}`,
    );
  }
  return addDays(from, r.int(0, span));
}
