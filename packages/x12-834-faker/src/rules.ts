// Business rules (RFC 00002, decision 10A): Level 3 checks that neither the
// X12 syntax nor pyx12 can make. Each rule is code with a citation, and
// `.build()` runs every rule that applies to the sender on the finished
// model. A violation fails the build and names the rule and its source.
//
// `docs/x12-834-faker/reference/rules.md` is generated from this list
// (reference.ts), so a new rule shows up there through the drift check.
//
// Rule ids are stable: tests, docs and error messages name them. Add new
// rules at the end of `rules`.
import { addDays, compare, formatCcyymmdd } from './dates.ts';
import type { Address, Enrollment834 } from './model.ts';
import { kpNw } from './profiles/kp-nw.ts';
import { kpWa } from './profiles/kp-wa.ts';
import { uhcMedicare } from './profiles/uhc-medicare.ts';
import { ump } from './profiles/ump.ts';

/** What a rule says about itself. */
export interface RuleMeta {
  /**
   * Where the rule comes from, for example `HCA-4.12 #70` (the row in the
   * guide's SORT column). `(inferred)` marks a rule the source implies but
   * doesn't state.
   */
  readonly source: string;
  /** One plain sentence: what must hold. */
  readonly description: string;
  /** The sender profiles it applies to. Leave out for every sender. */
  readonly senders?: readonly string[];
}

/** One business rule. */
export interface Rule extends RuleMeta {
  /** Stable kebab-case id, for example `audit-uses-030-xn`. */
  readonly id: string;
  /** Returns one message per problem; an empty list means the model passes. */
  readonly check: (model: Enrollment834) => readonly string[];
}

/** Makes a rule. `check` returns one message per problem it finds. */
export function rule(
  id: string,
  meta: RuleMeta,
  check: (model: Enrollment834) => readonly string[],
): Rule {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`rule id '${id}' isn't kebab-case`);
  }
  return {
    id,
    source: meta.source,
    description: meta.description,
    ...(meta.senders === undefined ? {} : { senders: [...meta.senders] }),
    check,
  };
}

/** Thrown by `.build()` when a model breaks a rule. */
export class RuleViolationError extends Error {
  readonly ruleId: string;
  readonly source: string;
  readonly problems: readonly string[];

  constructor(broken: Rule, problems: readonly string[]) {
    super(
      `rule '${broken.id}' (${broken.source}) failed: ${problems.join('; ')}`,
    );
    this.name = 'RuleViolationError';
    this.ruleId = broken.id;
    this.source = broken.source;
    this.problems = problems;
  }
}

/** Whether a rule applies to files from `sender`. */
export function appliesTo(r: Rule, sender: string): boolean {
  return r.senders === undefined || r.senders.includes(sender);
}

/**
 * Runs every rule in `list` that applies to `sender`, in order, and throws a
 * `RuleViolationError` for the first one that fails.
 */
export function checkRules(
  model: Enrollment834,
  sender: string,
  list: readonly Rule[] = rules,
): void {
  for (const r of list) {
    if (!appliesTo(r, sender)) continue;
    const problems = r.check(model);
    if (problems.length > 0) throw new RuleViolationError(r, problems);
  }
}

/** Every business rule, in the order `.build()` runs them. */
export const rules: readonly Rule[] = [
  rule(
    'audit-uses-030-xn',
    {
      source: 'HCA-4.12 #41, #70, #71, #190',
      description:
        'A monthly audit file (BGN08 `4`) uses only INS03 `030`, INS04 `XN` and HD01 `030`; a changes-only file (BGN08 `2`) never uses `030`.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      const audit = model.header.action === '4';
      model.members.forEach((m, i) => {
        const at = `member[${i}]`;
        if (audit) {
          if (m.maintenanceType !== '030') {
            problems.push(`${at} INS03 is '${m.maintenanceType}', not '030'`);
          }
          if (m.maintenanceReason !== 'XN') {
            problems.push(`${at} INS04 is '${m.maintenanceReason}', not 'XN'`);
          }
        } else if (m.maintenanceType === '030') {
          problems.push(`${at} INS03 is '030' in a changes-only file`);
        }
        m.coverages.forEach((c, j) => {
          const hd = `${at}.coverage[${j}] HD01`;
          if (audit && c.maintenanceType !== '030') {
            problems.push(`${hd} is '${c.maintenanceType}', not '030'`);
          } else if (!audit && c.maintenanceType === '030') {
            problems.push(`${hd} is '030' in a changes-only file`);
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'coverage-ends-on-or-after-start',
    {
      source: 'HCA-4.12 #197, #199 (inferred)',
      description:
        'A coverage end date (`DTP*349`) is on or after its start date (`DTP*348`). Equal dates are a cancel: the coverage never started.',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        m.coverages.forEach((c, j) => {
          if (c.end !== undefined && compare(c.end, c.start) < 0) {
            problems.push(
              `member[${i}].coverage[${j}] ends ${formatCcyymmdd(c.end)}, before it starts ${formatCcyymmdd(c.start)}`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'born-by-coverage-start',
    {
      source: 'HCA-4.12 #199 (inferred)',
      description:
        'A member is born on or before the start of each of their coverages (DMG02 ≤ `DTP*348`). A newborn may start on the birth date.',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const born = m.demographics.birthDate;
        m.coverages.forEach((c, j) => {
          if (compare(born, c.start) > 0) {
            problems.push(
              `member[${i}] is born ${formatCcyymmdd(born)}, after coverage[${j}] starts ${formatCcyymmdd(c.start)}`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'household-shares-coverage-level',
    {
      source: 'HCA-4.12 #194 (inferred)',
      description:
        'In a household (a subscriber and the dependents that follow it), every coverage in one line of business has the same coverage level (HD05): it is the family’s composition, not the member’s.',
    },
    (model) => {
      const problems: string[] = [];
      const levels = new Map<string, { level: string; at: string }>();
      model.members.forEach((m, i) => {
        if (m.subscriber) levels.clear();
        m.coverages.forEach((c, j) => {
          const at = `member[${i}].coverage[${j}]`;
          const first = levels.get(c.insuranceLine);
          if (first === undefined) {
            levels.set(c.insuranceLine, { level: c.coverageLevel, at });
          } else if (first.level !== c.coverageLevel) {
            problems.push(
              `${at} ${c.insuranceLine} HD05 is '${c.coverageLevel}', but ${first.at} has '${first.level}'`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'incorrect-member-on-change',
    {
      source: 'HCA-4.12 #70, #150, #161 (inferred)',
      description:
        'A member sent with an incorrect name or demographics (loop 2100B) is a change (INS03 `001`), and loop 2100B differs from loop 2100A in at least one value it carries.',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const was = m.incorrect;
        if (was === undefined) return;
        const at = `member[${i}]`;
        if (m.maintenanceType !== '001') {
          problems.push(
            `${at} has loop 2100B, but INS03 is '${m.maintenanceType}', not '001'`,
          );
        }
        const same =
          was.name.last === m.name.last &&
          was.name.first === m.name.first &&
          was.name.middle === m.name.middle &&
          was.name.suffix === m.name.suffix &&
          (was.ssn === undefined || was.ssn === m.ssn) &&
          (was.demographics === undefined ||
            (compare(was.demographics.birthDate, m.demographics.birthDate) ===
              0 &&
              was.demographics.gender === m.demographics.gender));
        if (same) {
          problems.push(`${at} loop 2100B repeats loop 2100A: nothing changed`);
        }
      });
      return problems;
    },
  ),
  rule(
    'dependent-shares-subscriber-plan',
    {
      source: 'HCA-4.12 #193, #194, #197 (inferred)',
      description:
        'In a household, each dependent coverage (HD03 and HD04) is one the subscriber also carries in the file: the plan is the family’s, and a dependent-only account still sends the subscriber’s ended coverage.',
    },
    (model) => {
      const problems: string[] = [];
      let head: { plans: Set<string>; at: string } | undefined;
      model.members.forEach((m, i) => {
        const at = `member[${i}]`;
        const plans = m.coverages.map((c) => `${c.insuranceLine} ${c.plan}`);
        if (m.subscriber) {
          head = { plans: new Set(plans), at };
          return;
        }
        const h = head;
        if (h === undefined) return;
        plans.forEach((plan, j) => {
          if (!h.plans.has(plan)) {
            problems.push(
              `${at}.coverage[${j}] is ${plan}, but subscriber ${h.at} has no such coverage`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'termination-reason',
    {
      source: 'HCA-4.12 #71',
      description:
        'A terminated member (INS03 `024`) says whether the termination is involuntary (INS04 `03`) or voluntary (INS04 `14`); a spouse (INS02 `01`) may instead leave through divorce (INS04 `01`).',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.maintenanceType !== '024') return;
        if (m.maintenanceReason === '03' || m.maintenanceReason === '14') {
          return;
        }
        if (m.maintenanceReason === '01' && m.relationship === '01') return;
        problems.push(
          `member[${i}] is terminated (INS03 '024'), but INS04 is '${m.maintenanceReason}', not '03' or '14'${m.relationship === '01' ? " or '01'" : ''}`,
        );
      });
      return problems;
    },
  ),
  rule(
    'termination-ends-coverage',
    {
      source: 'HCA-4.12 #70, #190, #197 (inferred)',
      description:
        'A terminated member (INS03 `024`) has every coverage terminated (HD01 `024`), and a terminated coverage has an end date (`DTP*349`).',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const at = `member[${i}]`;
        m.coverages.forEach((c, j) => {
          if (m.maintenanceType === '024' && c.maintenanceType !== '024') {
            problems.push(
              `${at} is terminated (INS03 '024'), but coverage[${j}] HD01 is '${c.maintenanceType}'`,
            );
          }
          if (c.maintenanceType === '024' && c.end === undefined) {
            problems.push(
              `${at}.coverage[${j}] is terminated (HD01 '024'), but has no end date (DTP*349)`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'hsa-flag-on-dental-subscriber',
    {
      source: 'HCA-4.12 #207',
      description:
        "The HSA/CDHP flag (`REF*17`) is only on a subscriber's dental coverage (HD03 `DEN`).",
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        m.coverages.forEach((c, j) => {
          if (c.familyHsa === undefined) return;
          const at = `member[${i}].coverage[${j}]`;
          if (!m.subscriber) {
            problems.push(
              `${at} has REF*17, but member[${i}] is a dependent, not the subscriber`,
            );
          }
          if (c.insuranceLine !== 'DEN') {
            problems.push(
              `${at} has REF*17, but HD03 is '${c.insuranceLine}', not 'DEN'`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'plan-change-ends-one-adds-another',
    {
      source: 'HCA-4.12 #70, #71, #190 (inferred)',
      description:
        'A plan change (INS04 `22`) is a change (INS03 `001`) that, in one line of business, ends a coverage (HD01 `024`) and adds one for another plan (HD01 `021`) starting the day after the old one ends.',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.maintenanceReason !== '22') return;
        const at = `member[${i}]`;
        if (m.maintenanceType !== '001') {
          problems.push(
            `${at} is a plan change (INS04 '22'), but INS03 is '${m.maintenanceType}', not '001'`,
          );
        }
        const indexed = m.coverages.map((c, j) => ({ c, j }));
        let pairs = 0;
        for (const { c: ended, j } of indexed) {
          if (ended.maintenanceType !== '024') continue;
          for (const { c: added, j: k } of indexed) {
            if (added.maintenanceType !== '021') continue;
            if (added.insuranceLine !== ended.insuranceLine) continue;
            pairs++;
            if (added.plan === ended.plan) {
              problems.push(
                `${at}.coverage[${j}] and coverage[${k}] are both ${ended.insuranceLine} ${ended.plan}: a plan change moves to another plan`,
              );
            }
            // A missing end date is `termination-ends-coverage`'s to report.
            if (
              ended.end !== undefined &&
              compare(addDays(ended.end, 1), added.start) !== 0
            ) {
              problems.push(
                `${at}.coverage[${k}] starts ${formatCcyymmdd(added.start)}, not the day after coverage[${j}] ends ${formatCcyymmdd(ended.end)}`,
              );
            }
          }
        }
        if (pairs === 0) {
          problems.push(
            `${at} is a plan change (INS04 '22'), but no line of business has both an ended (HD01 '024') and an added (HD01 '021') coverage`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'mailing-address-differs-from-residence',
    {
      source: 'HCA-4.12 #132–142, #167–178 (inferred)',
      description:
        'A member with a mailing address (loop 2100C) also has a residence address (N3 and N4 in loop 2100A), and the two differ: 2100C is sent only when mail goes somewhere else.',
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const mailing = m.mailingAddress;
        if (mailing === undefined) return;
        const at = `member[${i}]`;
        if (m.address === undefined) {
          problems.push(
            `${at} has a mailing address (loop 2100C) but no residence address (2100A N3 and N4)`,
          );
        } else if (sameAddress(m.address, mailing)) {
          problems.push(
            `${at} loop 2100C repeats the residence address: leave it out`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'one-spouse-or-partner',
    {
      source: 'HCA-4.12 #69 (inferred)',
      description:
        'A household has at most one spouse or domestic partner (INS02 `01` or `53`) who stays covered: one being terminated (INS03 `024`) can sit beside the one who replaces them.',
    },
    (model) => {
      const problems: string[] = [];
      let first: string | undefined;
      model.members.forEach((m, i) => {
        if (m.subscriber) first = undefined;
        if (m.relationship !== '01' && m.relationship !== '53') return;
        if (m.maintenanceType === '024') return;
        const at = `member[${i}]`;
        if (first === undefined) {
          first = at;
        } else {
          problems.push(
            `${at} (INS02 '${m.relationship}') is a second spouse or domestic partner in the household, after ${first}`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'divorce-ends-a-spouse',
    {
      source: 'HCA-4.12 #69, #71 (inferred)',
      description:
        'Divorce (INS04 `01`) is sent only on a spouse (INS02 `01`) who is being terminated (INS03 `024`).',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.maintenanceReason !== '01') return;
        if (m.relationship === '01' && m.maintenanceType === '024') return;
        problems.push(
          `member[${i}] has INS04 '01' (divorce), but is INS02 '${m.relationship}' with INS03 '${m.maintenanceType}', not a spouse ('01') being terminated ('024')`,
        );
      });
      return problems;
    },
  ),
  rule(
    'death-date-on-a-death',
    {
      source: 'HCA-4.12 #71, #77, #78 (inferred)',
      description:
        'A death date (INS12) is sent only on a member terminated (INS03 `024`) for reason `03`, and falls on or after the birth date (DMG02) and on or before the file date (BGN03). Reason `03` without a death date is an involuntary termination for another cause.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const died = m.deathDate;
        if (died === undefined) return;
        const at = `member[${i}] died ${formatCcyymmdd(died)} (INS12)`;
        if (m.maintenanceType !== '024' || m.maintenanceReason !== '03') {
          problems.push(
            `${at}, but has INS03 '${m.maintenanceType}' and INS04 '${m.maintenanceReason}', not '024' and '03'`,
          );
        }
        const born = m.demographics.birthDate;
        if (compare(died, born) < 0) {
          problems.push(`${at}, before being born ${formatCcyymmdd(born)}`);
        }
        if (compare(died, model.asOf) > 0) {
          problems.push(
            `${at}, after the file date ${formatCcyymmdd(model.asOf)}`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'disability-on-a-disabled-member',
    {
      source: 'HCA-4.12 #76, #181, #185 (inferred)',
      description:
        'Loop 2200 and INS04 `21` (disability) are sent only on a member marked disabled (INS10 `Y`). DSB01 is `1` (short-term) or `3` (permanent). The disability begins (`DTP*360`) on or after the birth date (DMG02); an end date (`DTP*361`) falls on or after the begin date, and a permanent disability has none.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const disabilities = m.disabilities ?? [];
        const ins10 =
          m.disabled === undefined ? 'empty' : `'${m.disabled ? 'Y' : 'N'}'`;
        if (m.disabled !== true) {
          if (disabilities.length > 0) {
            problems.push(
              `member[${i}] has loop 2200, but INS10 is ${ins10}, not 'Y'`,
            );
          }
          if (m.maintenanceReason === '21') {
            problems.push(
              `member[${i}] has INS04 '21' (disability), but INS10 is ${ins10}, not 'Y'`,
            );
          }
        }
        const born = m.demographics.birthDate;
        disabilities.forEach((d, j) => {
          const at = `member[${i}].disability[${j}]`;
          if (d.type !== '1' && d.type !== '3') {
            problems.push(`${at} DSB01 is '${d.type}', not '1' or '3'`);
          }
          if (compare(d.start, born) < 0) {
            problems.push(
              `${at} begins ${formatCcyymmdd(d.start)} (DTP*360), before the member is born ${formatCcyymmdd(born)}`,
            );
          }
          if (d.end === undefined) return;
          if (compare(d.end, d.start) < 0) {
            problems.push(
              `${at} ends ${formatCcyymmdd(d.end)} (DTP*361), before it begins ${formatCcyymmdd(d.start)}`,
            );
          }
          if (d.type === '3') {
            problems.push(
              `${at} is permanent (DSB01 '3'), but ends ${formatCcyymmdd(d.end)} (DTP*361)`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'signature-date-for-kaiser-and-medicare',
    {
      source: 'HCA-4.12 #202',
      description:
        'The signature date (`DTP*300`) goes only to the carriers the guide names: UnitedHealthcare Medicare Advantage (MAPD), Kaiser WA, Kaiser NW and Regence, which administers UMP and so is `ump` here.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const payers = [uhcMedicare, kpWa, kpNw, ump].map(
        (r) => r.values.payerId?.value,
      );
      if (payers.includes(model.payer.id)) return [];
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        m.coverages.forEach((c, j) => {
          if (c.signatureDate === undefined) return;
          problems.push(
            `member[${i}].coverage[${j}] has DTP*300, but the payer is '${model.payer.id}', not UnitedHealthcare Medicare Advantage, Kaiser WA, Kaiser NW or UMP`,
          );
        });
      });
      return problems;
    },
  ),
  rule(
    'cobra-eligibility-type',
    {
      source: 'HCA-4.12 #71, #87 (inferred)',
      description:
        'A member sent for INS04 `09` (COBRA) has a REF*1L whose first byte, the eligibility type, is `C`; HCA leaves INS07 unused (HCA-4.12 #74).',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.maintenanceReason !== '09') return;
        if (m.groupNumber === undefined) {
          problems.push(`member[${i}] has INS04 '09' (COBRA), but no REF*1L`);
        } else if (!m.groupNumber.startsWith('C')) {
          problems.push(
            `member[${i}] has INS04 '09' (COBRA), but REF*1L begins '${m.groupNumber.slice(0, 1)}', not 'C'`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'retiree-eligibility-type',
    {
      source: 'HCA-4.12 #71, #87, #110 (inferred)',
      description:
        'A member sent for INS04 `04` (retirement) is the subscriber, with a REF*1L whose first byte, the eligibility type, is `R`, and a retirement date (`DTP*286`). `DTP*286` is the subscriber retirement date, so it is sent on the subscriber only.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.retirementDate !== undefined && !m.subscriber) {
          problems.push(
            `member[${i}] has DTP*286 (retirement), but is not the subscriber`,
          );
        }
        if (m.maintenanceReason !== '04') return;
        const at = `member[${i}] has INS04 '04' (retirement)`;
        if (!m.subscriber) {
          problems.push(`${at}, but is not the subscriber`);
        }
        if (m.groupNumber === undefined) {
          problems.push(`${at}, but no REF*1L`);
        } else if (!m.groupNumber.startsWith('R')) {
          problems.push(
            `${at}, but REF*1L begins '${m.groupNumber.slice(0, 1)}', not 'R'`,
          );
        }
        if (m.retirementDate === undefined) {
          problems.push(`${at}, but no DTP*286`);
        }
      });
      return problems;
    },
  ),
  rule(
    'medicare-plan-code',
    {
      source: 'HCA-4.12 #73, #94, #95, #110 (inferred)',
      description:
        'A member with a Medicare plan code (INS06 `A`, `B` or `C`) has a Medicare claim number (`REF*F6`) and the date Medicare starts (`DTP*338`); a member without one has neither.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.medicarePlan === undefined) {
          if (m.medicareClaimNumber !== undefined) {
            problems.push(`member[${i}] has REF*F6, but no INS06`);
          }
          if (m.medicareStart !== undefined) {
            problems.push(`member[${i}] has DTP*338, but no INS06`);
          }
          return;
        }
        const at = `member[${i}] has INS06 '${m.medicarePlan}'`;
        if (!['A', 'B', 'C'].includes(m.medicarePlan)) {
          problems.push(`${at}, not 'A', 'B' or 'C'`);
        }
        if (m.medicareClaimNumber === undefined) {
          problems.push(`${at}, but no REF*F6`);
        }
        if (m.medicareStart === undefined) {
          problems.push(`${at}, but no DTP*338`);
        }
      });
      return problems;
    },
  ),
  rule(
    'medicare-part-d-for-ump',
    {
      source: 'HCA-4.12 #212–239 (inferred)',
      description:
        'Medicare Part D (loop 2700) goes only to Regence. The guide’s Regence file is addressed to UMP (`UNIFORM MEDICAL ALL PLANS`, with UMP’s tax ID and policy number), so Regence is `ump` here.',
      senders: ['hcaPebb'],
    },
    (model) => {
      if (model.payer.id === ump.values.payerId?.value) return [];
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.medicarePartD === undefined) return;
        problems.push(
          `member[${i}] has loop 2700, but the payer is '${model.payer.id}', not UMP`,
        );
      });
      return problems;
    },
  ),
  rule(
    'medicare-part-d-on-a-medicare-member',
    {
      source: 'HCA-4.12 #73, #212–239 (inferred)',
      description:
        'Medicare Part D (loop 2700) is sent only on a member with a Medicare plan code (INS06). The Part D date (`DTP*007`) is sent when the indicator (`REF*ZZ`) is `Y`, and only then.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const partD = m.medicarePartD;
        if (partD === undefined) return;
        if (m.medicarePlan === undefined) {
          problems.push(`member[${i}] has loop 2700, but no INS06`);
        }
        if (partD.enrolled && partD.date === undefined) {
          problems.push(
            `member[${i}] has Medicare Part D indicator 'Y', but no Part D date (DTP*007)`,
          );
        }
        if (!partD.enrolled && partD.date !== undefined) {
          problems.push(
            `member[${i}] has Medicare Part D indicator 'N', but a Part D date (DTP*007)`,
          );
        }
      });
      return problems;
    },
  ),
  rule(
    'no-reinstatement',
    {
      source: 'HCA-4.12 #70',
      description:
        'HCA sends no reinstatement: its INS03 list has only `001`, `021`, `024` and `030`, so neither a member (INS03) nor a coverage (HD01) is `025`.',
      senders: ['hcaPebb'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        const at = `member[${i}]`;
        if (m.maintenanceType === '025') {
          problems.push(`${at} INS03 is '025', which HCA doesn't send`);
        }
        m.coverages.forEach((c, j) => {
          if (c.maintenanceType === '025') {
            problems.push(
              `${at}.coverage[${j}] HD01 is '025', which HCA doesn't send`,
            );
          }
        });
      });
      return problems;
    },
  ),
  rule(
    'reinstatement-codes',
    {
      source: 'WAHBE-2025 pp.21, 43',
      description:
        'A reinstated member (INS03 `025`) has INS04 `EC`, member benefit selection, and every coverage reinstated too (HD01 `025`), with a start date (`DTP*348`) and no end date (`DTP*349`).',
      senders: ['wahbe'],
    },
    (model) => {
      const problems: string[] = [];
      model.members.forEach((m, i) => {
        if (m.maintenanceType !== '025') return;
        const at = `member[${i}] is reinstated (INS03 '025')`;
        if (m.maintenanceReason !== 'EC') {
          problems.push(
            `${at}, but INS04 is '${m.maintenanceReason}', not 'EC'`,
          );
        }
        m.coverages.forEach((c, j) => {
          if (c.maintenanceType !== '025') {
            problems.push(
              `${at}, but coverage[${j}] HD01 is '${c.maintenanceType}', not '025'`,
            );
          }
          if (c.end !== undefined) {
            problems.push(
              `${at}, but coverage[${j}] has an end date (DTP*349)`,
            );
          }
        });
      });
      return problems;
    },
  ),
];

function sameAddress(a: Address, b: Address): boolean {
  return (
    a.lines.join('\n') === b.lines.join('\n') &&
    a.city === b.city &&
    a.state === b.state &&
    a.zip === b.zip
  );
}
