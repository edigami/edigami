// The typed 834 model (RFC 00003, decision 2): what most callers want from
// a file. Field names follow the faker's glossary
// (docs/x12-834-faker/concepts/glossary.md), so the faker's truth and this
// model read alike; the parser imports nothing from the faker.
//
// - Codes stay as sent (`'021'`, not `'addition'`); `codes.ts` exports the
//   names of the codes the parser checks.
// - A `D8` date is an ISO string, `'2027-01-01'`, and an `RD8` period a
//   `DateRange`, where the guide allows one. A date that isn't a real
//   calendar date (an `invalid-date` issue), or in any other format, is kept
//   as sent.
// - A value the guide marks situational is left out when the file doesn't
//   send it. One the guide requires is always there, `''` if the file
//   leaves it empty.

/** An `RD8` period, `CCYYMMDD-CCYYMMDD`: its first and last day, as ISO strings. */
export interface DateRange {
  /** The first day, such as `2027-01-01`. */
  readonly start: string;
  /** The last day, such as `2027-12-31`. */
  readonly end: string;
}

/** What `tryParse` reads from a file. */
export interface Enrollment834File {
  /** Every 834 transaction set in the file, in file order. */
  readonly transactionSets: readonly BenefitEnrollment[];
}

/** One 834 transaction set, from ST to SE. */
export interface BenefitEnrollment {
  /** BGN, and the REF*38 after it. */
  readonly header: Header;
  /** Loop 1000A, N1*P5. */
  readonly sponsor: Party;
  /** Loop 1000B, N1*IN. */
  readonly payer: Party;
  /**
   * Loop 1000C, N1*BO or N1*TV, in file order: up to two brokers or TPAs;
   * left out when none is sent.
   */
  readonly brokers?: readonly Broker[];
  /** Loop 2000, in file order. */
  readonly members: readonly Member[];
}

/** The BGN segment, and the REF*38 after it. */
export interface Header {
  /** BGN01, for example `00` original. */
  readonly purpose: string;
  /** BGN02: the sender's reference for this file. */
  readonly reference: string;
  /** BGN03. */
  readonly date: string;
  /** BGN04, `HHMM` or longer, as sent. */
  readonly time: string;
  /** BGN08: `2` changes only, `4` full file (audit). */
  readonly action: string;
  /** REF*38: the master policy number. */
  readonly policyNumber?: string;
}

/** An N1 party: the sponsor (1000A) or the payer (1000B). */
export interface Party {
  /** N102. */
  readonly name: string;
  /** N103, for example `FI` (federal tax ID). */
  readonly idQualifier: string;
  /** N104. */
  readonly id: string;
}

/** Loop 1000C: a broker or TPA, and its account (1100C). */
export interface Broker {
  /** N101: `BO` broker or sales office, `TV` third-party administrator (TPA). */
  readonly role: string;
  /** N102: the agency's name, or the person's. */
  readonly name: string;
  /**
   * N103, for example `FI` (federal tax ID) for a broker agency or `94` for
   * a broker person, whose N104 is their state license number.
   */
  readonly idQualifier: string;
  /** N104. */
  readonly id: string;
  /** Loop 1100C, ACT: the account the receiver gave the broker or TPA. */
  readonly account?: BrokerAccount;
}

/** Loop 1100C, ACT: a broker's or TPA's account. */
export interface BrokerAccount {
  /** ACT01: the account number. */
  readonly number: string;
  /** ACT06: a second account number. */
  readonly secondNumber?: string;
}

/** One member: loop 2000 and the loops in it. */
export interface Member {
  /** INS01: `true` for `Y`, the subscriber. */
  readonly subscriber: boolean;
  /** INS02, for example `18` self. */
  readonly relationship: string;
  /** INS03, for example `021` addition. */
  readonly maintenanceType: string;
  /** INS04, for example `28` initial enrollment. */
  readonly maintenanceReason: string;
  /** INS05, for example `A` active. */
  readonly benefitStatus: string;
  /** INS06-1: the Medicare plan, for example `C` Parts A and B. */
  readonly medicarePlan?: string;
  /** INS08, for example `FT` full-time. */
  readonly employmentStatus?: string;
  /** INS10: `true` for `Y`, the member is disabled; `false` otherwise. */
  readonly disabled?: boolean;
  /** INS12, with INS11 `D8`: the date the member died. */
  readonly deathDate?: string;
  /** REF*0F: the subscriber's identifier, repeated on every member. */
  readonly subscriberId: string;
  /** REF*1L: the group or policy number. */
  readonly groupNumber?: string;
  /** REF*F6: the member's Medicare health insurance claim number. */
  readonly medicareClaimNumber?: string;
  /**
   * Every REF but REF*0F, REF*1L and REF*F6, which have their own fields,
   * in file order: more IDs the member has, such as `17` a client reporting
   * category or `23` a client number; left out when none is sent.
   */
  readonly references?: readonly ReferenceId[];
  /** DTP*286: the date the subscriber retires. */
  readonly retirementDate?: string;
  /** DTP*338: the date Medicare Part A or Part B starts. */
  readonly medicareStart?: string;
  /** DTP*303: the date this change to the member takes effect. */
  readonly maintenanceEffectiveDate?: string;
  /** DTP*473: the first day of the member's Medicaid eligibility. */
  readonly medicaidStart?: string;
  /** DTP*474: the last day of the member's Medicaid eligibility. */
  readonly medicaidEnd?: string;
  /** Loop 2100A, NM103–NM107: the current name. */
  readonly name: PersonName;
  /** NM109, when NM108 is `34`. */
  readonly ssn?: string;
  /**
   * Loop 2100A, PER03–PER08: up to three ways to reach the member, in file
   * order; left out when PER isn't sent. PER01 is always `IP` (insured
   * party), and PER02 isn't used.
   */
  readonly contact?: readonly Communication[];
  /** Loop 2100A, N3 and N4. */
  readonly address?: Address;
  /** Loop 2100A, DMG. */
  readonly demographics?: Demographics;
  /** Loop 2100A, ICM: the member's income; left out when ICM isn't sent. */
  readonly income?: Income;
  /**
   * Loop 2100A, AMT: amounts tied to the member's policy, one per AMT, in
   * file order; left out when none is sent.
   */
  readonly amounts?: readonly Amount[];
  /** Loop 2100A, HLH: the member's health information; left out when HLH isn't sent. */
  readonly health?: HealthInformation;
  /**
   * Loop 2100A, LUI: the languages the member reads, writes or speaks, one
   * per LUI, in file order; left out when none is sent.
   */
  readonly languages?: readonly Language[];
  /**
   * Loop 2100B: what the member was known as before a correction, for
   * example the last name before a marriage. When it is sent, 2100A's
   * NM101 is `74` (corrected insured).
   */
  readonly incorrect?: IncorrectMember;
  /** Loop 2100C, N3 and N4: where mail goes, when not to `address`. */
  readonly mailingAddress?: Address;
  /**
   * Loop 2100D, up to three, in file order: who employs the member; left
   * out when none is sent.
   */
  readonly employers?: readonly MemberEmployer[];
  /** Loop 2200, one per DSB, in file order; left out when none is sent. */
  readonly disabilities?: readonly Disability[];
  /** Loop 2300, one per HD, in file order. */
  readonly coverages: readonly Coverage[];
  // HCA sends Medicare Part D this way.
  /**
   * Loop 2700, one per LX between LS*2700 and LE*2700, in file order; left
   * out when none is sent.
   */
  readonly reportingCategories?: readonly ReportingCategory[];
}

/** Loop 2100D: one of the member's employers. NM101 is always `36` (employer). */
export interface MemberEmployer {
  /** NM102: `1` a person, `2` an organization. */
  readonly entityType: string;
  /** NM103: the organization's name, or the person's last name. */
  readonly name?: string;
  /** NM104: a person's first name. */
  readonly first?: string;
  /** NM105: a person's middle name. */
  readonly middle?: string;
  /** NM107: a person's generational suffix, such as `JR`. */
  readonly suffix?: string;
  /** NM108: `24` an employer ID (EIN) or `34` a Social Security number. */
  readonly idQualifier?: string;
  /** NM109: the employer's ID. */
  readonly id?: string;
  /** PER02: the name of the person to contact; left out when not sent. */
  readonly contactName?: string;
  /**
   * PER03–PER08: up to three ways to reach the employer, in file order; left
   * out when PER isn't sent. PER01 is always `EP` (employer contact).
   */
  readonly contact?: readonly Communication[];
  /** N3 and N4: the employer's address. */
  readonly address?: Address;
}

/** Loop 2100A, ICM: what the member earns. */
export interface Income {
  /** ICM01: how often `amount` is paid, for example `4` monthly. */
  readonly frequency: string;
  /** ICM02: the wage amount, in dollars, as sent, such as `1850.50`. */
  readonly amount: string;
  /** ICM03: the hours worked per `frequency`. */
  readonly hours?: string;
  /** ICM04: where the member works, a code the sender defines. */
  readonly location?: string;
  /** ICM05: the member's salary grade. */
  readonly salaryGrade?: string;
}

/** Loop 2100A, HLH01–HLH03; HLH04–HLH07 aren't used. */
export interface HealthInformation {
  /**
   * HLH01, as sent: for example `T` tobacco use, `S` substance abuse, `U`
   * both, `X` pregnancy or `N` none of them.
   */
  readonly code: string;
  /** HLH02: the member's height, in inches, as sent. */
  readonly height?: string;
  /** HLH03: the member's weight, in pounds, as sent. */
  readonly weight?: string;
}

/**
 * Loop 2100A, LUI01–LUI04: one of the member's languages, as a code
 * (LUI01 and LUI02), a description (LUI03), or both. LUI05 isn't used.
 */
export interface Language {
  /** LUI01, as sent: `LE` for ISO 639 codes, `LD` for NISO Z39.53 codes. */
  readonly qualifier?: string;
  /** LUI02: the language code, such as `eng`. */
  readonly code?: string;
  /** LUI03: the language's name, as sent. */
  readonly description?: string;
  /**
   * LUI04, as sent: `5` reading, `6` writing, `7` speaking or `8` native
   * language.
   */
  readonly use?: string;
}

/** AMT01–AMT02: one amount, such as a premium or a contribution. */
export interface Amount {
  /**
   * AMT01, as sent: for example `D2` a contribution the member pays, `B9`
   * an outstanding debt, `FK` income or `P3` a premium contribution.
   */
  readonly qualifier: string;
  /** AMT02: the amount, in dollars, as sent, such as `20` or `20.50`. */
  readonly amount: string;
}

/** One type and number pair of a PER segment: PER03–PER04, 05–06 or 07–08. */
export interface Communication {
  /** For example `TE` telephone, `AP` alternate phone or `EM` email. */
  readonly type: string;
  /** The phone number or email address, as sent. */
  readonly number: string;
}

/** Loop 2700, and the loop 2750 in it: one reporting category. */
export interface ReportingCategory {
  /** N102, with N101 `75`: what the category is, such as `MCARE PRTD IND`. */
  readonly name: string;
  /** REF01, for example `ZZ` mutually defined. */
  readonly referenceQualifier?: string;
  /** REF02: the category's value, such as `Y`. */
  readonly reference?: string;
  /** DTP*007: the category's date, or its period. */
  readonly date?: string | DateRange;
}

/** Loop 2200: one DSB segment and its dates. */
export interface Disability {
  /** DSB01, for example `1` short-term or `3` permanent. */
  readonly type: string;
  /** DTP*360: the first day of the disability. */
  readonly start?: string;
  /** DTP*361: the last day of the disability. */
  readonly end?: string;
}

/** Loop 2100B: the previous name and, if they changed, other values. */
export interface IncorrectMember {
  /** NM103–NM107, with NM101 `70`. */
  readonly name: PersonName;
  /** NM109, when NM108 is `34`: the previous SSN. */
  readonly ssn?: string;
  /** DMG: the previous birth date and gender. */
  readonly demographics?: Demographics;
}

/** A person's name, from an NM1 segment. */
export interface PersonName {
  /** NM103. */
  readonly last: string;
  /** NM104. */
  readonly first?: string;
  /** NM105. */
  readonly middle?: string;
  /** NM107: a generational suffix, such as `JR`. */
  readonly suffix?: string;
}

/** An address, from the N3 and N4 segments. */
export interface Address {
  /** N301 and, if sent, N302. */
  readonly lines: readonly string[];
  /** N401. */
  readonly city: string;
  /** N402. */
  readonly state?: string;
  /** N403. */
  readonly zip?: string;
  /** N405 and N406, which only loop 2100A sends: an area or a county. */
  readonly location?: Location;
}

/** N405–N406: a location the address is in. */
export interface Location {
  /** N405, as sent: `60` an area or `CY` a county. */
  readonly qualifier: string;
  /** N406: the location's code. */
  readonly id: string;
}

/** A member's birth date and gender, from a DMG segment. */
export interface Demographics {
  /** DMG02, with DMG01 `D8`. */
  readonly birthDate: string;
  /** DMG03, for example `F`. */
  readonly gender: string;
}

/** Loop 2300: one HD segment and its dates. */
export interface Coverage {
  /** HD01, for example `021` addition. */
  readonly maintenanceType: string;
  /** HD03, for example `HLT` health. */
  readonly insuranceLine: string;
  /** HD04: the plan code. */
  readonly plan?: string;
  /** HD05, for example `EMP` employee only. */
  readonly coverageLevel?: string;
  /** DTP*348: the first day of coverage, or a period. */
  readonly start?: string | DateRange;
  /** DTP*349: the last day of coverage, or a period. */
  readonly end?: string | DateRange;
  /**
   * DTP*300: the signature date. On HD01 `001`, `021` or `030`, the date the
   * signature takes effect; on `024`, the date it ends.
   */
  readonly signatureDate?: string | DateRange;
  /** DTP*303: the date this change to the coverage takes effect, or a period. */
  readonly maintenanceEffectiveDate?: string | DateRange;
  // HCA sends five blanks then `Y` or `N`: whether the subscriber's family is
  // in an HSA/CDHP health plan.
  /** REF*17, as sent. */
  readonly clientReportingCategory?: string;
  /**
   * Loop 2300, AMT: amounts tied to the coverage, one per AMT, in file
   * order; left out when none is sent.
   */
  readonly amounts?: readonly Amount[];
  /**
   * Loop 2310, one per LX, in file order: up to 30 providers; left out when
   * none is sent.
   */
  readonly providers?: readonly CoverageProvider[];
  /**
   * Loop 2320, one per COB, in file order: up to five other policies the
   * member holds; left out when none is sent.
   */
  readonly otherInsurance?: readonly OtherInsurance[];
}

/** Loop 2320: another policy the member holds, for coordination of benefits. */
export interface OtherInsurance {
  /** COB01: `P` primary, `S` secondary, `T` tertiary, `U` unknown. */
  readonly payerSequence: string;
  /** COB02: the member's policy or group number with the other insurer. */
  readonly policyNumber?: string;
  /** COB03: `1` coordinated, `5` unknown, `6` not coordinated. */
  readonly coordination: string;
  /**
   * COB04, each repetition as sent: the services the other policy covers,
   * up to nine, for example `1` medical care, `35` dental care or `89`
   * prescription drugs; left out when COB04 isn't sent.
   */
  readonly serviceTypes?: readonly string[];
  /**
   * REF, one per REF, in file order: up to four more IDs the member has
   * with the other insurer, `6P` a group number, `SY` an SSN, `60` an
   * account suffix code or `ZZ` one the sender and receiver agree on; left
   * out when none is sent.
   */
  readonly references?: readonly ReferenceId[];
  /** DTP*344: when the other coverage began. */
  readonly start?: string;
  /** DTP*345: when the other coverage ended. */
  readonly end?: string;
  /**
   * Loop 2330, one per NM1, in file order: up to three; left out when none
   * is sent.
   */
  readonly insurers?: readonly OtherInsurer[];
}

/** REF01–REF02: one more ID, by qualifier. */
export interface ReferenceId {
  /** REF01, as sent: what kind of ID it is. */
  readonly qualifier: string;
  /** REF02: the ID. */
  readonly id: string;
}

/** Loop 2330: who provides the other insurance. */
export interface OtherInsurer {
  /** NM101: `36` an employer, `GW` a group, `IN` an insurer. */
  readonly entity: string;
  /** NM102: `2` an organization, the only value the guide allows. */
  readonly entityType: string;
  /** NM103: the name. */
  readonly name?: string;
  /** NM108: `FI` a tax ID, `NI` a NAIC code or `XV` a CMS plan ID. */
  readonly idQualifier?: string;
  /** NM109: the ID. */
  readonly id?: string;
  /** N3 and N4: the address. */
  readonly address?: Address;
  /**
   * PER03–PER04: the other insurer's phone number, as `TE`; left out when
   * PER isn't sent. PER01 is always `CN` (general contact), and PER02 and
   * PER05–PER09 aren't used.
   */
  readonly contact?: readonly Communication[];
}

/**
 * Loop 2310: a provider under one coverage, such as the member's primary
 * care provider.
 */
export interface CoverageProvider {
  /** NM101, for example `P3` primary care provider. */
  readonly role: string;
  /** NM102: `1` a person, `2` an organization. */
  readonly entityType: string;
  /** NM103: the organization's name, or the person's last name. */
  readonly name?: string;
  /** NM104: a person's first name. */
  readonly first?: string;
  /** NM105: a person's middle name. */
  readonly middle?: string;
  /** NM107: a person's generational suffix, such as `JR`. */
  readonly suffix?: string;
  /** NM108, for example `XX` the NPI or `SV` a service provider number. */
  readonly idQualifier?: string;
  /** NM109: the provider's ID. */
  readonly id?: string;
  /** NM110, for example `25` an established patient or `72` unknown. */
  readonly relationship: string;
  /** N3 and N4: the provider's address. */
  readonly address?: Address;
  /**
   * PER03–PER08 of each PER, up to two, in file order: ways to reach the
   * provider; left out when PER isn't sent. PER01 is always `IC`
   * (information contact), and PER02 isn't used.
   */
  readonly contact?: readonly Communication[];
  /** PLA: why the member's provider changed; left out when PLA isn't sent. */
  readonly change?: ProviderChange;
}

/**
 * Loop 2310, PLA03 and PLA05. PLA01 is always `2` (change) and PLA02 always
 * `1P` (provider); PLA04 isn't used.
 */
export interface ProviderChange {
  /** PLA03: the date the change takes effect, as an ISO string. */
  readonly date: string;
  /**
   * PLA05, as sent: for example `22` a plan change, `AH` the member moved
   * or `AI` no reason given.
   */
  readonly reason: string;
}
