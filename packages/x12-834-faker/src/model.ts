// The domain model: what an 834 file says, as plain data. `.build()` returns
// one of these (RFC 00002, decision 4); render.ts turns it into segments.
// Every value is JSON-safe (strings, numbers, booleans, arrays, plain
// objects), so a model can be written to `.truth.json` and read back
// unchanged. Dates are `PlainDate`s, never JavaScript `Date`s.
//
// Field comments name the X12 element each value lands in. Codes stay as the
// X12 strings rather than friendlier names, so the model reads like the guide.
import type { PlainDate } from './dates.ts';

/** One 834 file: the envelope parties, the header and every member. */
export interface Enrollment834 {
  /** The file's date: ISA09, GS04 and BGN03. */
  readonly asOf: PlainDate;
  /** `HHMM`: ISA10, GS05 and BGN04. */
  readonly time: string;
  readonly interchange: Interchange;
  readonly header: Header;
  /** Loop 1000A, N1*P5. */
  readonly sponsor: Party;
  /** Loop 1000B, N1*IN. */
  readonly payer: Party;
  /**
   * Loop 1000C, N1*BO, in file order: the brokers the members enrolled
   * through. Only some senders send them, for example WAHBE: the broker
   * agency and the broker person (WAHBE-2025 pp.30–31). A group sending to
   * Blue Cross of Idaho may add the broker's account (BCI-1.3 p.9).
   */
  readonly brokers?: readonly Broker[];
  /** Loop 2000, in file order. */
  readonly members: readonly Member[];
}

/** Who sends the file and who receives it. */
export interface Interchange {
  /** ISA05. */
  readonly senderQualifier: string;
  /** ISA06. */
  readonly senderId: string;
  /** ISA07. */
  readonly receiverQualifier: string;
  /** ISA08. */
  readonly receiverId: string;
  /** ISA15: `T` test, `P` production. */
  readonly usage: 'P' | 'T';
  /** GS02. */
  readonly groupSenderCode: string;
  /** GS03. */
  readonly groupReceiverCode: string;
}

/** The BGN segment. Its date and time come from the file's `asOf` and `time`. */
export interface Header {
  /** BGN01: `00` original. */
  readonly purpose: '00';
  /** BGN02: the sender's reference for this file. */
  readonly reference: string;
  /** BGN08: `2` changes only, `4` full file (audit). */
  readonly action: '2' | '4';
  /**
   * REF*38, right after BGN: the master policy number. Situational: only
   * some carriers get one, for example DeltaCare from HCA (HCA-4.12 #45).
   */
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

/** A broker: loop 1000C, N1*BO (WAHBE-2025 pp.30–31; BCI-1.3 p.9). */
export interface Broker {
  /** N102: the agency's name, or the person's. */
  readonly name: string;
  /**
   * N103: `FI` (federal tax ID) for a broker agency, `94` for a broker
   * person, whose N104 is their state license number.
   */
  readonly idQualifier: 'FI' | '94';
  /** N104. */
  readonly id: string;
  /**
   * Loop 1100C, ACT, after the N1*BO: the account the receiver gave the
   * broker (BCI-1.3 p.9). Left out when the sender doesn't send it, as
   * WAHBE doesn't.
   */
  readonly account?: BrokerAccount;
}

/** A broker's account: loop 1100C, ACT (BCI-1.3 p.9). */
export interface BrokerAccount {
  /** ACT01: the account number. */
  readonly number: string;
  /** ACT06: a second account number, if the receiver gave one. */
  readonly secondNumber?: string;
}

/** INS06, the Medicare plan code (HCA-4.12 #73). */
export type MedicarePlan =
  /** Medicare Part A. */
  | 'A'
  /** Medicare Part B. */
  | 'B'
  /** Medicare Parts A and B. */
  | 'C';

/**
 * Loop 2700, Medicare Part D (HCA-4.12 #212–239): LS*2700, an LX loop for
 * the indicator and one for the date, each with N1*75 naming the category,
 * then LE*2700.
 */
export interface MedicarePartD {
  /**
   * LX*1, N1*75 `MCARE PRTD IND` and REF*ZZ: `true` writes `Y` (the member
   * has Medicare Part D), `false` writes `N`.
   */
  readonly enrolled: boolean;
  /**
   * LX*2, N1*75 `MCARE PRTD DT` and DTP*007: the date Part D takes effect.
   * Sent with `enrolled` `true` only (rule `medicare-part-d-on-a-medicare-member`).
   */
  readonly date?: PlainDate;
}

/** One member: loop 2000 and its 2100A–C, 2200, 2300 and 2700 loops. */
export interface Member {
  /** INS01: `true` writes `Y` (the subscriber), `false` writes `N`. */
  readonly subscriber: boolean;
  /** INS02, for example `18` self. */
  readonly relationship: string;
  /** INS03, for example `021` addition. */
  readonly maintenanceType: string;
  /** INS04, for example `28` initial enrollment. */
  readonly maintenanceReason: string;
  /** INS05, for example `A` active. */
  readonly benefitStatus: string;
  /**
   * INS06: the Medicare plan the member has, `A` Part A, `B` Part B or `C`
   * both (HCA-4.12 #73). Sent with `medicareClaimNumber` and `medicareStart`
   * (rule `medicare-plan-code`). Default: left out.
   */
  readonly medicarePlan?: MedicarePlan;
  /** INS08, for example `FT` full-time. Subscribers only. */
  readonly employmentStatus?: string;
  /**
   * INS10: `true` writes `Y` (the member is disabled), `false` writes `N`
   * (HCA-4.12 #76). Default: left out.
   */
  readonly disabled?: boolean;
  /**
   * INS12, written with INS11 `D8`: the date the member died
   * (HCA-4.12 #77, #78). Sent on a member terminated (INS03 `024`) for
   * reason `03` (rule `death-date-on-a-death`).
   */
  readonly deathDate?: PlainDate;
  /** REF*0F: the subscriber's identifier, repeated on every member. */
  readonly subscriberId: string;
  /** REF*1L: the group or policy number. */
  readonly groupNumber?: string;
  /**
   * REF*F6: the member's Medicare health insurance claim number
   * (HCA-4.12 #94–95), sent with `medicarePlan`.
   */
  readonly medicareClaimNumber?: string;
  /**
   * DTP*286: the date the subscriber retires (HCA-4.12 #110). Subscribers
   * only, sent with INS04 `04` (rule `retiree-eligibility-type`).
   */
  readonly retirementDate?: PlainDate;
  /**
   * DTP*338: the date Medicare Part A and/or Part B starts (HCA-4.12 #110),
   * sent with `medicarePlan`.
   */
  readonly medicareStart?: PlainDate;
  /** NM103–NM105. */
  readonly name: PersonName;
  /** NM109 with NM108 `34`. */
  readonly ssn?: string;
  /**
   * PER, after NM1: how to reach the member, with PER01 `IP` (insured
   * party). WAHBE sends it on the subscriber (WAHBE-2025 pp.33–34); HCA
   * doesn't send it. Default: left out.
   */
  readonly contact?: Contact;
  /** N3 and N4. */
  readonly address?: Address;
  /** DMG. */
  readonly demographics: Demographics;
  /**
   * ICM, after DMG: the member's income. Indiana sends it for HIP members
   * when the eligibility system has it, monthly (IHCP-6.8 p.18); HCA and
   * WAHBE don't send it. Default: left out.
   */
  readonly income?: Income;
  /**
   * AMT, after ICM: amounts tied to the member's policy, one per qualifier.
   * Indiana sends them for HIP members only (IHCP-6.8 pp.18–19); HCA and
   * WAHBE don't send them. Default: none.
   */
  readonly amounts?: readonly MemberAmount[];
  /**
   * HLH, after AMT: the member's health information. WAHBE sends it for
   * subscribers and dependents, as tobacco use (WAHBE-2025 p.34); HCA and
   * Indiana don't send it. Default: left out.
   */
  readonly health?: HealthInformation;
  /**
   * LUI, after HLH: the languages the member reads or speaks, one LUI each.
   * WAHBE sends one for writing and one for speaking (WAHBE-2025 pp.34–35);
   * HCA doesn't send it. Default: none.
   */
  readonly languages?: readonly MemberLanguage[];
  /**
   * Loop 2100B: what the member was known as before a correction or change,
   * for example the last name before a marriage. When present, 2100A's
   * NM101 is `74` (corrected insured) instead of `IL`.
   */
  readonly incorrect?: IncorrectMember;
  /**
   * Loop 2100C (NM1*31, N3, N4): where the member's mail goes, sent only
   * when it differs from the residence address (HCA-4.12 #167–178).
   */
  readonly mailingAddress?: Address;
  /**
   * Loop 2100D (NM1*36, PER): the member's employer. Apex asks for its name
   * and, if available, a phone number (APEX-1.1 p.11); HCA, WAHBE and
   * Indiana don't send it. Default: left out.
   */
  readonly employer?: MemberEmployer;
  /**
   * Loop 2200, one each (HCA-4.12 #180–187): sent on a member with INS10
   * `Y` (rule `disability-on-a-disabled-member`).
   */
  readonly disabilities?: readonly Disability[];
  /** Loop 2300, one HD each. */
  readonly coverages: readonly Coverage[];
  /**
   * Loop 2700: Medicare Part D (HCA-4.12 #212–239). HCA sends it to Regence,
   * which administers UMP, so only to `ump` (rule `medicare-part-d-for-ump`),
   * and only on a member with INS06 (rule
   * `medicare-part-d-on-a-medicare-member`). Default: left out.
   */
  readonly medicarePartD?: MedicarePartD;
}

/** Loop 2100B: the member's previous name and, if they changed, other values. */
export interface IncorrectMember {
  /** NM103–NM105, with NM101 `70`. */
  readonly name: PersonName;
  /** NM109 with NM108 `34`: the previous SSN, if it changed. */
  readonly ssn?: string;
  /** DMG: the previous birth date and gender, if either changed. */
  readonly demographics?: Demographics;
}

/** Loop 2100D: the member's employer, an organization (NM102 `2`). */
export interface MemberEmployer {
  /** NM103: the employer's name (APEX-1.1 p.11). */
  readonly name: string;
  /**
   * PER04, with PER01 `EP` (employer contact) and PER03 `TE`: the
   * employer's phone number, if available (APEX-1.1 p.11). Default: no PER.
   */
  readonly phone?: string;
}

/**
 * PER03–PER08: one to three ways to reach the member, in file order. WAHBE
 * sends the primary phone, an alternate phone and an email, and leaves out
 * any it doesn't have (WAHBE-2025 p.33, footnote 32).
 */
export type Contact =
  | readonly [Communication]
  | readonly [Communication, Communication]
  | readonly [Communication, Communication, Communication];

/** One PER03/PER04 pair (or PER05/06, PER07/08). */
export interface Communication {
  /** `TE` telephone, `AP` alternate phone, `EM` email (WAHBE-2025 pp.33–34). */
  readonly type: 'TE' | 'AP' | 'EM';
  /** The number or address. */
  readonly number: string;
}

/** ICM01–ICM02: how much the member earns, and per what period. */
export interface Income {
  /** ICM01: `4` monthly, the only one Indiana sends (IHCP-6.8 p.18). */
  readonly frequency: '4';
  /** ICM02: the wage amount, in dollars, such as `1850` or `1850.50`. */
  readonly amount: string;
}

/** AMT01–AMT02: one amount tied to the member's policy. */
export interface MemberAmount {
  /**
   * AMT01, the two Indiana sends for HIP (IHCP-6.8 p.19): `D2` the monthly
   * POWER account contribution, `B9` the outstanding debt.
   */
  readonly qualifier: 'D2' | 'B9';
  /** AMT02: the amount, in dollars, such as `20` or `20.50`. */
  readonly amount: string;
}

/** HLH01: the member's health information. */
export interface HealthInformation {
  /**
   * HLH01, the two WAHBE sends (WAHBE-2025 p.34): `T` tobacco use, `N` no
   * tobacco use. HLH02 and HLH03, height and weight, are left out: WAHBE
   * sends `1` in both for now, and says it will stop.
   */
  readonly code: 'T' | 'N';
}

/**
 * LUI: one language of the member's. LUI01 is always `LE`, the ISO 639
 * code list, as WAHBE sends it (WAHBE-2025 p.35); LUI03 is left out.
 */
export interface MemberLanguage {
  /** LUI02: the ISO 639 code, three lowercase letters, such as `eng`. */
  readonly code: string;
  /** LUI04, the two WAHBE sends: `6` writing, `7` speaking. */
  readonly use: '6' | '7';
}

export interface PersonName {
  /** NM103. */
  readonly last: string;
  /** NM104. */
  readonly first: string;
  /** NM105. */
  readonly middle?: string;
  /** NM107: a generational suffix, such as `JR` or `III`. */
  readonly suffix?: string;
}

export interface Address {
  /** N301 and, if there is a second line, N302. */
  readonly lines: readonly [string] | readonly [string, string];
  /** N401. */
  readonly city: string;
  /** N402. */
  readonly state: string;
  /** N403. */
  readonly zip: string;
}

export interface Demographics {
  /** DMG02, written with DMG01 `D8`. */
  readonly birthDate: PlainDate;
  /** DMG03. */
  readonly gender: 'F' | 'M' | 'U';
}

/** HD03: `HLT` health, `DEN` dental, `VIS` vision. */
export type InsuranceLine = 'HLT' | 'DEN' | 'VIS';

/** Loop 2200: one DSB segment and its DTP dates. */
export interface Disability {
  /**
   * DSB01: `1` short-term or `3` permanent, the codes HCA sends
   * (HCA-4.12 #181). DSB02 stays blank (#182).
   */
  readonly type: string;
  /** DTP*360: the first day of the disability (HCA-4.12 #185). */
  readonly start: PlainDate;
  /** DTP*361: the last day of the disability (HCA-4.12 #185). */
  readonly end?: PlainDate;
}

/** One HD segment and its DTP dates. */
export interface Coverage {
  /** HD01, for example `021` addition. */
  readonly maintenanceType: string;
  /** HD03. */
  readonly insuranceLine: InsuranceLine;
  /** HD04: the plan code. */
  readonly plan: string;
  /** HD05, for example `EMP` employee only. */
  readonly coverageLevel: string;
  /** DTP*348: the first day of coverage. */
  readonly start: PlainDate;
  /** DTP*349: the last day of coverage. */
  readonly end?: PlainDate;
  /**
   * DTP*300, after DTP*348 and DTP*349: the signature date (HCA-4.12 #202).
   * On HD01 `001`, `021` or `030` it is the date the signature takes effect;
   * on `024`, the date it ends. HCA sends it only to Medicare Advantage
   * (`uhcMedicare`), Kaiser WA and NW, and Regence, which administers UMP
   * (`ump`; rule `signature-date-for-kaiser-and-medicare`). Default: left out.
   */
  readonly signatureDate?: PlainDate;
  /**
   * REF*17, after the DTPs: whether the subscriber's family is enrolled in an
   * HSA/CDHP health plan, rendered as five blanks and then `Y` or `N`
   * (HCA-4.12 #207–210). Situational: HCA sends it on a subscriber's dental
   * coverage only (rule `hsa-flag-on-dental-subscriber`). A dental-only file
   * doesn't carry the health plan, so the scenario sets the flag.
   */
  readonly familyHsa?: boolean;
  /**
   * AMT, after the DTPs and before REF*17: amounts tied to the coverage, one
   * per qualifier. Indiana sends them for HIP on the second loop 2300, the
   * one for Potential Plus (IHCP-6.8 pp.20, 37); HCA and WAHBE don't send
   * them. Default: none.
   */
  readonly amounts?: readonly CoverageAmount[];
  /**
   * Loop 2310, after REF*17: the member's primary care provider under this
   * coverage, as LX*1 and NM1*P3. Indiana sends the member's PMP
   * (IHCP-6.8 p.38), and Blue Cross of Idaho the primary care physician
   * (BCI-1.3 p.19); HCA and WAHBE don't send it. Default: none.
   */
  readonly provider?: CoverageProvider;
  /**
   * Loop 2320, after loop 2310: the member's other insurance, one loop each,
   * at most five. Apex Health Solutions asks for it (APEX-1.1 p.12), and
   * Indiana sends it for HHW, HCC and PATH members (IHCP-6.8 p.39); HCA,
   * WAHBE and Blue Cross of Idaho don't send it. Default: none.
   */
  readonly otherInsurance?: readonly OtherInsurance[];
}

/** Other insurance the member has: loop 2320, COB and its DTPs, and 2330. */
export interface OtherInsurance {
  /**
   * COB01: where the other insurer stands in paying: `P` primary, `S`
   * secondary, `T` tertiary, `U` unknown. Apex doesn't say which it wants;
   * it processes every contract holder as Apex being primary
   * (APEX-1.1 p.18).
   */
  readonly payerSequence: 'P' | 'S' | 'T' | 'U';
  /**
   * COB02: the member's policy or group number with the other insurer
   * (APEX-1.1 p.12). Default: none.
   */
  readonly policyNumber?: string;
  /**
   * COB03: `1` the benefits are coordinated, `5` unknown, `6` not
   * coordinated. Apex doesn't say which it wants.
   */
  readonly coordination: '1' | '5' | '6';
  /** DTP*344: when the other coverage began, if known (APEX-1.1 p.12). */
  readonly start?: PlainDate;
  /** DTP*345: when the other coverage ended, if known (APEX-1.1 p.12). */
  readonly end?: PlainDate;
  /**
   * Loop 2330, NM1: the other insurer, by name (APEX-1.1 p.12). Default:
   * none.
   */
  readonly insurer?: OtherInsurer;
}

/** Loop 2330's NM1: who provides the other insurance. */
export interface OtherInsurer {
  /**
   * NM101: `36` an employer, `GW` a group, `IN` an insurer
   * (APEX-1.1 p.12). NM102 is always `2`, an organization.
   */
  readonly entity: '36' | 'GW' | 'IN';
  /** NM103: the other insurer's name (APEX-1.1 p.12). */
  readonly name: string;
}

/** The member's primary care provider: loop 2310, LX*1 and NM1*P3. */
export interface CoverageProvider {
  /**
   * NM102: `1` a person, `2` an organization. Indiana sends `2`
   * (IHCP-6.8 p.38); Idaho sends either (BCI-1.3 p.19).
   */
  readonly entityType: '1' | '2';
  /** NM103: the organization's name, or the person's last name (BCI-1.3 p.19). */
  readonly name: string;
  /**
   * NM108: `XX` the NPI, which Indiana sends when it has one; `34` an SSN or
   * `FI` a federal tax ID for a provider without one (IHCP-6.8 p.38); `SV` a
   * service provider number (BCI-1.3 p.19).
   */
  readonly idQualifier: 'XX' | '34' | 'FI' | 'SV';
  /** NM109: the provider's ID. */
  readonly id: string;
  /**
   * NM110: `25` an established patient, `26` not established, `72` unknown
   * (BCI-1.3 p.19). Indiana doesn't say which it sends.
   */
  readonly relationship: '25' | '26' | '72';
}

/** AMT01–AMT02: one amount tied to the coverage. */
export interface CoverageAmount {
  /**
   * AMT01, the two Indiana sends for HIP Potential Plus (IHCP-6.8 p.37):
   * `FK` the member's income, `P3` the member's POWER account contribution.
   */
  readonly qualifier: 'FK' | 'P3';
  /** AMT02: the amount, in dollars, such as `20` or `20.50`. */
  readonly amount: string;
}
