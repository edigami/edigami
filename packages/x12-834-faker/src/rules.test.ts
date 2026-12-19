import { describe, expect, it } from 'vitest';
import { Transaction834Builder } from './builder.ts';
import { plainDate } from './dates.ts';
import type { Coverage, Disability, Enrollment834, Member } from './model.ts';
import { deltaCare } from './profiles/delta-care.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { kpNw } from './profiles/kp-nw.ts';
import { kpWa } from './profiles/kp-wa.ts';
import type { SenderProfile } from './profiles/profile.ts';
import { uhcMedicare } from './profiles/uhc-medicare.ts';
import { ump } from './profiles/ump.ts';
import { wahbe } from './profiles/wahbe.ts';
import { rulesReference } from './reference.ts';
import {
  appliesTo,
  checkRules,
  type Rule,
  RuleViolationError,
  rule,
  rules,
} from './rules.ts';
import { addSubscriberAloneModel } from './sample-model.ts';
import { scenarios } from './scenarios/index.ts';

const sample = addSubscriberAloneModel;
const [first] = sample.members as [Member];
const [coverage] = first.coverages as [Coverage];

/** The sample model with its one member and one coverage changed. */
function withMember(
  member: Partial<Member>,
  cov: Partial<Coverage> = {},
  action: '2' | '4' = '2',
): Enrollment834 {
  return {
    ...sample,
    header: { ...sample.header, action },
    members: [{ ...first, ...member, coverages: [{ ...coverage, ...cov }] }],
  };
}

function byId(id: string): Rule {
  const found = rules.find((r) => r.id === id);
  if (found === undefined) throw new Error(`no rule '${id}'`);
  return found;
}

describe('rule()', () => {
  it('refuses an id that isn’t kebab-case', () => {
    expect(() =>
      rule('Audit_Rule', { source: 'test', description: 'x' }, () => []),
    ).toThrow(/kebab-case/);
  });

  it('applies to every sender unless it names some', () => {
    const any = rule('any', { source: 'test', description: 'x' }, () => []);
    const only = rule(
      'only',
      { source: 'test', description: 'x', senders: ['hcaPebb'] },
      () => [],
    );
    expect(appliesTo(any, 'wahbe')).toBe(true);
    expect(appliesTo(only, 'hcaPebb')).toBe(true);
    expect(appliesTo(only, 'wahbe')).toBe(false);
  });
});

describe('no-reinstatement', () => {
  const r = byId('no-reinstatement');

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes the maintenance types HCA sends', () => {
    expect(r.check(sample)).toEqual([]);
  });

  it('flags INS03 and HD01 `025`', () => {
    const model = withMember(
      { maintenanceType: '025' },
      { maintenanceType: '025' },
    );
    expect(r.check(model)).toEqual([
      "member[0] INS03 is '025', which HCA doesn't send",
      "member[0].coverage[0] HD01 is '025', which HCA doesn't send",
    ]);
  });
});

describe('reinstatement-codes', () => {
  const r = byId('reinstatement-codes');

  it('applies to wahbe only', () => {
    expect(r.senders).toEqual(['wahbe']);
  });

  it('passes a reinstatement with INS04 `EC` and HD01 `025`', () => {
    const model = withMember(
      { maintenanceType: '025', maintenanceReason: 'EC' },
      { maintenanceType: '025' },
    );
    expect(r.check(model)).toEqual([]);
  });

  it('ignores a member who isn’t reinstated', () => {
    expect(r.check(sample)).toEqual([]);
  });

  it('flags another reason, another HD01 and an end date', () => {
    const model = withMember(
      { maintenanceType: '025', maintenanceReason: '28' },
      { maintenanceType: '021', end: plainDate(2027, 12, 31) },
    );
    expect(r.check(model)).toEqual([
      "member[0] is reinstated (INS03 '025'), but INS04 is '28', not 'EC'",
      "member[0] is reinstated (INS03 '025'), but coverage[0] HD01 is '021', not '025'",
      "member[0] is reinstated (INS03 '025'), but coverage[0] has an end date (DTP*349)",
    ]);
  });
});

describe('checkRules()', () => {
  const failing = rule(
    'always-fails',
    { source: 'TEST #1', description: 'x', senders: ['hcaPebb'] },
    () => ['one', 'two'],
  );

  it('throws for a failing rule, naming the rule, its source and each problem', () => {
    let error: unknown;
    try {
      checkRules(sample, 'hcaPebb', [failing]);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RuleViolationError);
    const v = error as RuleViolationError;
    expect(v.message).toBe("rule 'always-fails' (TEST #1) failed: one; two");
    expect(v.ruleId).toBe('always-fails');
    expect(v.source).toBe('TEST #1');
    expect(v.problems).toEqual(['one', 'two']);
  });

  it('skips a rule for another sender', () => {
    expect(() => checkRules(sample, 'wahbe', [failing])).not.toThrow();
  });

  it('passes the sample model and every registered scenario', () => {
    expect(() => checkRules(sample, 'hcaPebb')).not.toThrow();
    for (const s of scenarios) {
      for (const seed of [s.seed, 1, 2, 3]) {
        expect(() => s.build(seed), `${s.id} seed ${seed}`).not.toThrow();
      }
    }
  });
});

describe('the rule list', () => {
  it('has unique ids, each with a source and a description', () => {
    const ids = rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of rules) {
      expect(r.source, r.id).not.toBe('');
      expect(r.description, r.id).toMatch(/\.$/);
    }
  });

  it('names only senders that exist', () => {
    const known = [hcaPebb.name, wahbe.name];
    for (const r of rules) {
      for (const s of r.senders ?? []) expect(known, r.id).toContain(s);
    }
  });
});

describe('audit-uses-030-xn', () => {
  const r = byId('audit-uses-030-xn');
  const audit = { maintenanceType: '030', maintenanceReason: 'XN' };

  it('passes an audit file of 030/XN and a changes-only file without 030', () => {
    expect(r.check(withMember(audit, { maintenanceType: '030' }, '4'))).toEqual(
      [],
    );
    expect(r.check(sample)).toEqual([]);
  });

  it('flags any other INS03, INS04 or HD01 in an audit file', () => {
    expect(r.check(withMember({}, {}, '4'))).toEqual([
      "member[0] INS03 is '021', not '030'",
      "member[0] INS04 is '28', not 'XN'",
      "member[0].coverage[0] HD01 is '021', not '030'",
    ]);
  });

  it('flags 030 in a changes-only file', () => {
    expect(r.check(withMember(audit, { maintenanceType: '030' }))).toEqual([
      "member[0] INS03 is '030' in a changes-only file",
      "member[0].coverage[0] HD01 is '030' in a changes-only file",
    ]);
  });

  it('applies only to hcaPebb', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });
});

describe('coverage-ends-on-or-after-start', () => {
  const r = byId('coverage-ends-on-or-after-start');

  it('passes an open coverage, a later end and a cancel (end = start)', () => {
    expect(r.check(sample)).toEqual([]);
    expect(r.check(withMember({}, { end: plainDate(2027, 6, 30) }))).toEqual(
      [],
    );
    expect(r.check(withMember({}, { end: coverage.start }))).toEqual([]);
  });

  it('flags an end before the start', () => {
    expect(r.check(withMember({}, { end: plainDate(2026, 12, 31) }))).toEqual([
      'member[0].coverage[0] ends 20261231, before it starts 20270101',
    ]);
  });
});

describe('born-by-coverage-start', () => {
  const r = byId('born-by-coverage-start');

  it('passes a birth on the start date', () => {
    const born = { ...first.demographics, birthDate: coverage.start };
    expect(r.check(withMember({ demographics: born }))).toEqual([]);
  });

  it('flags a birth after the start', () => {
    const born = { ...first.demographics, birthDate: plainDate(2027, 1, 2) };
    expect(r.check(withMember({ demographics: born }))).toEqual([
      'member[0] is born 20270102, after coverage[0] starts 20270101',
    ]);
  });
});

describe('household-shares-coverage-level', () => {
  const r = byId('household-shares-coverage-level');
  const dependent: Member = {
    ...first,
    subscriber: false,
    relationship: '19',
    coverages: [{ ...coverage, coverageLevel: 'ECH' }],
  };
  const dental: Coverage = { ...coverage, insuranceLine: 'DEN' };
  const family = (...members: Member[]): Enrollment834 => ({
    ...sample,
    members,
  });
  const head = (level: string, ...more: Coverage[]): Member => ({
    ...first,
    coverages: [{ ...coverage, coverageLevel: level }, ...more],
  });

  it('passes a household that shares HD05 in each line', () => {
    expect(r.check(family(head('ECH'), dependent))).toEqual([]);
  });

  it('lets each line have its own level', () => {
    const dep = {
      ...dependent,
      coverages: [{ ...dental, coverageLevel: 'FAM' }],
    };
    expect(
      r.check(family(head('ECH', { ...dental, coverageLevel: 'FAM' }), dep)),
    ).toEqual([]);
  });

  it('starts a new household at each subscriber', () => {
    expect(r.check(family(head('ECH'), dependent, head('EMP')))).toEqual([]);
  });

  it('flags a dependent whose HD05 differs from the subscriber’s', () => {
    expect(r.check(family(head('EMP'), dependent))).toEqual([
      "member[1].coverage[0] HLT HD05 is 'ECH', but member[0].coverage[0] has 'EMP'",
    ]);
  });

  it('compares dependents with each other when the subscriber has no coverage', () => {
    const spouse = {
      ...dependent,
      relationship: '01',
      coverages: [{ ...coverage, coverageLevel: 'ESP' }],
    };
    expect(
      r.check(family({ ...first, coverages: [] }, dependent, spouse)),
    ).toEqual([
      "member[2].coverage[0] HLT HD05 is 'ESP', but member[1].coverage[0] has 'ECH'",
    ]);
  });
});

describe('incorrect-member-on-change', () => {
  const r = byId('incorrect-member-on-change');
  const oldName = { ...first.name, last: 'TESTOLD' };

  it('passes a change whose loop 2100B differs from 2100A', () => {
    expect(
      r.check(
        withMember(
          { maintenanceType: '001', incorrect: { name: oldName } },
          { maintenanceType: '001' },
        ),
      ),
    ).toEqual([]);
  });

  it('passes a change of only the SSN or only the birth date', () => {
    const ssn = { name: first.name, ssn: '900010009' };
    const dmg = {
      name: first.name,
      demographics: { ...first.demographics, birthDate: plainDate(1980, 1, 1) },
    };
    for (const incorrect of [ssn, dmg]) {
      expect(
        r.check(withMember({ maintenanceType: '001', incorrect })),
      ).toEqual([]);
    }
  });

  it('flags loop 2100B on a member that isn’t a change', () => {
    expect(r.check(withMember({ incorrect: { name: oldName } }))).toEqual([
      "member[0] has loop 2100B, but INS03 is '021', not '001'",
    ]);
  });

  it('flags loop 2100B that repeats 2100A', () => {
    const incorrect = {
      name: first.name,
      ssn: first.ssn as string,
      demographics: first.demographics,
    };
    expect(r.check(withMember({ maintenanceType: '001', incorrect }))).toEqual([
      'member[0] loop 2100B repeats loop 2100A: nothing changed',
    ]);
  });

  it('passes members without loop 2100B', () => {
    expect(r.check(sample)).toEqual([]);
  });
});

describe('dependent-shares-subscriber-plan', () => {
  const r = byId('dependent-shares-subscriber-plan');
  const child = (...coverages: Coverage[]): Member => ({
    ...first,
    subscriber: false,
    relationship: '19',
    coverages,
  });
  const dental: Coverage = {
    ...coverage,
    insuranceLine: 'DEN',
    plan: 'EDIGAMI-DELTA-PPO',
  };
  const family = (...members: Member[]): Enrollment834 => ({
    ...sample,
    members,
  });

  it('passes a dependent on the subscriber’s plan', () => {
    expect(r.check(family(first, child(coverage)))).toEqual([]);
  });

  it('passes a dependent in fewer lines than the subscriber', () => {
    const head = { ...first, coverages: [coverage, dental] };
    expect(r.check(family(head, child(dental)))).toEqual([]);
  });

  it('flags a dependent on another plan or line', () => {
    const other = { ...coverage, plan: 'EDIGAMI-OTHER' };
    expect(r.check(family(first, child(other, dental)))).toEqual([
      'member[1].coverage[0] is HLT EDIGAMI-OTHER, but subscriber member[0] has no such coverage',
      'member[1].coverage[1] is DEN EDIGAMI-DELTA-PPO, but subscriber member[0] has no such coverage',
    ]);
  });

  it('compares each dependent with its own subscriber', () => {
    const dentalHead = { ...first, coverages: [dental] };
    expect(
      r.check(family(first, child(coverage), dentalHead, child(coverage))),
    ).toEqual([
      'member[3].coverage[0] is HLT EDIGAMI-UMP-CLASSIC, but subscriber member[2] has no such coverage',
    ]);
  });
});

describe('termination-reason', () => {
  const r = byId('termination-reason');

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes an involuntary or voluntary termination', () => {
    for (const reason of ['03', '14']) {
      const model = withMember({
        maintenanceType: '024',
        maintenanceReason: reason,
      });
      expect(r.check(model)).toEqual([]);
    }
  });

  it('ignores INS04 on a member who isn’t terminated', () => {
    expect(r.check(withMember({ maintenanceReason: '28' }))).toEqual([]);
  });

  it('flags a termination with another reason', () => {
    const model = withMember({
      maintenanceType: '024',
      maintenanceReason: '07',
    });
    expect(r.check(model)).toEqual([
      "member[0] is terminated (INS03 '024'), but INS04 is '07', not '03' or '14'",
    ]);
  });

  it('passes a spouse who leaves through divorce', () => {
    const model = withMember({
      subscriber: false,
      relationship: '01',
      maintenanceType: '024',
      maintenanceReason: '01',
    });
    expect(r.check(model)).toEqual([]);
  });

  it('flags divorce on a terminated member who isn’t a spouse', () => {
    const model = withMember({
      maintenanceType: '024',
      maintenanceReason: '01',
    });
    expect(r.check(model)).toEqual([
      "member[0] is terminated (INS03 '024'), but INS04 is '01', not '03' or '14'",
    ]);
  });

  it('names divorce as an option when the member is a spouse', () => {
    const model = withMember({
      subscriber: false,
      relationship: '01',
      maintenanceType: '024',
      maintenanceReason: '07',
    });
    expect(r.check(model)).toEqual([
      "member[0] is terminated (INS03 '024'), but INS04 is '07', not '03' or '14' or '01'",
    ]);
  });
});

describe('termination-ends-coverage', () => {
  const r = byId('termination-ends-coverage');
  const end = plainDate(2026, 12, 31);

  it('passes a terminated member whose coverage ends', () => {
    const model = withMember(
      { maintenanceType: '024', maintenanceReason: '14' },
      { maintenanceType: '024', end },
    );
    expect(r.check(model)).toEqual([]);
  });

  it('passes an end date on a coverage that isn’t terminated', () => {
    expect(r.check(withMember({}, { end }))).toEqual([]);
  });

  it('flags a terminated member with coverage that isn’t terminated', () => {
    const model = withMember(
      { maintenanceType: '024', maintenanceReason: '14' },
      { end },
    );
    expect(r.check(model)).toEqual([
      "member[0] is terminated (INS03 '024'), but coverage[0] HD01 is '021'",
    ]);
  });

  it('flags a terminated coverage with no end date', () => {
    const model = withMember(
      { maintenanceType: '001', maintenanceReason: 'XN' },
      { maintenanceType: '024' },
    );
    expect(r.check(model)).toEqual([
      "member[0].coverage[0] is terminated (HD01 '024'), but has no end date (DTP*349)",
    ]);
  });
});

describe('Transaction834Builder runs the rules', () => {
  const file = {
    asOf: plainDate(2026, 12, 10),
    time: '0930',
    reference: 'EDIGAMI-0001',
  } as const;
  const health: Coverage = {
    maintenanceType: '021',
    insuranceLine: 'HLT',
    plan: 'EDIGAMI-UMP-CLASSIC',
    coverageLevel: 'EMP',
    start: plainDate(2027, 1, 1),
  };
  const addition = {
    maintenanceType: '021',
    maintenanceReason: '28',
    benefitStatus: 'A',
  } as const;

  it('fails the build of an audit file with an addition', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: ump })
      .file({ ...file, action: '4' })
      .addSubscriber(addition, (m) => m.addCoverage(health));
    expect(() => b.build()).toThrow(RuleViolationError);
    expect(() => b.build()).toThrow(
      /rule 'audit-uses-030-xn' \(HCA-4\.12 #41, #70, #71, #190\)/,
    );
  });

  it('fails the build when a given birth date is after coverage starts', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: ump })
      .file({ ...file, action: '2' })
      .addSubscriber(
        { ...addition, demographics: { birthDate: plainDate(2027, 3, 1) } },
        (m) => m.addCoverage(health),
      );
    expect(() => b.build()).toThrow(/born-by-coverage-start/);
  });

  it('fails the build of a termination with no end date', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: ump })
      .file({ ...file, action: '2' })
      .addSubscriber(
        { maintenanceType: '024', maintenanceReason: '14', benefitStatus: 'A' },
        (m) => m.addCoverage({ ...health, maintenanceType: '024' }),
      );
    expect(() => b.build()).toThrow(/termination-ends-coverage/);
  });

  it('skips sender rules for another sender', () => {
    // A test-only sender with hcaPebb's values under another name.
    const other: SenderProfile<'otherSender'> = {
      ...hcaPebb,
      name: 'otherSender',
    };
    const b = new Transaction834Builder({
      sender: other,
      receiver: { ...ump, sender: 'otherSender' },
    })
      .file({ ...file, action: '4' })
      .addSubscriber(addition, (m) => m.addCoverage(health));
    expect(() => b.build()).not.toThrow();
  });
});

describe('reference/rules.md', () => {
  it('lists every rule with its source', () => {
    const doc = rulesReference();
    expect(doc.path).toBe('docs/x12-834-faker/reference/rules.md');
    for (const r of rules) {
      expect(doc.content).toContain(`## \`${r.id}\``);
      expect(doc.content).toContain(`- Source: ${r.source}`);
    }
  });
});

describe('hsa-flag-on-dental-subscriber', () => {
  const r = byId('hsa-flag-on-dental-subscriber');

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it("passes the flag on a subscriber's dental coverage, Y or N", () => {
    for (const familyHsa of [true, false]) {
      const model = withMember({}, { insuranceLine: 'DEN', familyHsa });
      expect(r.check(model)).toEqual([]);
    }
  });

  it('passes coverage without the flag on any member and line', () => {
    expect(r.check(withMember({ subscriber: false }))).toEqual([]);
  });

  it('flags the flag on a dependent', () => {
    const model = withMember(
      { subscriber: false },
      { insuranceLine: 'DEN', familyHsa: true },
    );
    expect(r.check(model)).toEqual([
      'member[0].coverage[0] has REF*17, but member[0] is a dependent, not the subscriber',
    ]);
  });

  it('flags the flag on health or vision coverage', () => {
    for (const insuranceLine of ['HLT', 'VIS'] as const) {
      const model = withMember({}, { insuranceLine, familyHsa: false });
      expect(r.check(model)).toEqual([
        `member[0].coverage[0] has REF*17, but HD03 is '${insuranceLine}', not 'DEN'`,
      ]);
    }
  });
});

describe('plan-change-ends-one-adds-another', () => {
  const r = byId('plan-change-ends-one-adds-another');
  const planChange = { maintenanceType: '001', maintenanceReason: '22' };
  const ended: Coverage = {
    ...coverage,
    maintenanceType: '024',
    plan: 'EDIGAMI-UMP-CLASSIC',
    start: plainDate(2026, 1, 1),
    end: plainDate(2026, 12, 31),
  };
  const added: Coverage = {
    ...coverage,
    maintenanceType: '021',
    plan: 'EDIGAMI-UMP-SELECT',
    start: plainDate(2027, 1, 1),
  };

  /** The sample model with one member and the given coverages. */
  function withCoverages(
    member: Partial<Member>,
    coverages: readonly Coverage[],
  ): Enrollment834 {
    return { ...sample, members: [{ ...first, ...member, coverages }] };
  }

  it('applies to every sender', () => {
    expect(r.senders).toBeUndefined();
  });

  it('passes a change that ends one plan and adds another the next day', () => {
    expect(r.check(withCoverages(planChange, [ended, added]))).toEqual([]);
  });

  it('ignores a member who isn’t a plan change', () => {
    expect(r.check(sample)).toEqual([]);
  });

  it('flags a plan change that isn’t a change', () => {
    const model = withCoverages({ ...planChange, maintenanceType: '021' }, [
      ended,
      added,
    ]);
    expect(r.check(model)).toEqual([
      "member[0] is a plan change (INS04 '22'), but INS03 is '021', not '001'",
    ]);
  });

  it('flags a plan change with no ended and added coverage in one line', () => {
    const dental: Coverage = { ...added, insuranceLine: 'DEN' };
    for (const coverages of [[ended], [added], [ended, dental]]) {
      expect(r.check(withCoverages(planChange, coverages))).toEqual([
        "member[0] is a plan change (INS04 '22'), but no line of business has both an ended (HD01 '024') and an added (HD01 '021') coverage",
      ]);
    }
  });

  it('flags a plan change back to the same plan', () => {
    const same: Coverage = { ...added, plan: ended.plan };
    expect(r.check(withCoverages(planChange, [ended, same]))).toEqual([
      'member[0].coverage[0] and coverage[1] are both HLT EDIGAMI-UMP-CLASSIC: a plan change moves to another plan',
    ]);
  });

  it('flags a new plan that doesn’t start the day after the old one ends', () => {
    const starts = [
      [plainDate(2027, 1, 2), '20270102'],
      [plainDate(2026, 12, 31), '20261231'],
    ] as const;
    for (const [start, text] of starts) {
      const late: Coverage = { ...added, start };
      expect(r.check(withCoverages(planChange, [ended, late]))).toEqual([
        `member[0].coverage[1] starts ${text}, not the day after coverage[0] ends 20261231`,
      ]);
    }
  });

  it('leaves a missing end date to termination-ends-coverage', () => {
    const { end: _, ...open } = ended;
    expect(r.check(withCoverages(planChange, [open, added]))).toEqual([]);
  });
});

describe('mailing-address-differs-from-residence', () => {
  const r = byId('mailing-address-differs-from-residence');
  const residence = first.address;
  if (residence === undefined) throw new Error('the sample has no address');
  const poBox = { ...residence, lines: ['PO BOX 100'] } as const;

  it('applies to every sender', () => {
    expect(r.senders).toBeUndefined();
  });

  it('passes a member without a mailing address', () => {
    expect(r.check(sample)).toEqual([]);
  });

  it('passes a mailing address that differs from the residence', () => {
    expect(r.check(withMember({ mailingAddress: poBox }))).toEqual([]);
    for (const other of [
      { ...residence, city: 'LACEY' },
      { ...residence, zip: '98599' },
      { ...residence, state: 'OR' },
      { ...residence, lines: [residence.lines[0], 'APT 1'] as const },
    ]) {
      expect(r.check(withMember({ mailingAddress: other }))).toEqual([]);
    }
  });

  it('flags a mailing address that repeats the residence', () => {
    expect(r.check(withMember({ mailingAddress: { ...residence } }))).toEqual([
      'member[0] loop 2100C repeats the residence address: leave it out',
    ]);
  });

  it('flags a mailing address without a residence', () => {
    const { address: _, ...homeless } = first;
    const model: Enrollment834 = {
      ...sample,
      members: [{ ...homeless, mailingAddress: poBox }],
    };
    expect(r.check(model)).toEqual([
      'member[0] has a mailing address (loop 2100C) but no residence address (2100A N3 and N4)',
    ]);
  });

  it('flags a dependent that repeats the residence it shares', () => {
    const model = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed: 1 },
    ).file({
      asOf: plainDate(2026, 12, 10),
      time: '0930',
      reference: 'EDIGAMI-0001',
      action: '2',
    });
    expect(() =>
      model
        .addSubscriber({
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          address: residence,
        })
        .addDependent({
          relationship: '01',
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          mailingAddress: residence,
        })
        .build(),
    ).toThrow(
      "rule 'mailing-address-differs-from-residence' (HCA-4.12 #132–142, #167–178 (inferred)) failed: member[1] loop 2100C repeats the residence address: leave it out",
    );
  });
});

describe('one-spouse-or-partner', () => {
  const r = byId('one-spouse-or-partner');

  /** The sample subscriber, then one dependent per relationship given. */
  function household(
    ...dependents: (readonly [string, string?])[]
  ): Enrollment834 {
    return {
      ...sample,
      members: [
        first,
        ...dependents.map(([relationship, maintenanceType = '021']) => ({
          ...first,
          subscriber: false,
          relationship,
          maintenanceType,
        })),
      ],
    };
  }

  it('applies to every sender', () => {
    expect(r.senders).toBeUndefined();
  });

  it('passes one spouse, or one partner, with children', () => {
    expect(r.check(household(['01'], ['19'], ['10']))).toEqual([]);
    expect(r.check(household(['53'], ['10']))).toEqual([]);
  });

  it('passes a terminated spouse beside a new partner', () => {
    expect(r.check(household(['01', '024'], ['53']))).toEqual([]);
  });

  it('counts each household on its own', () => {
    const model = household(['01']);
    expect(
      r.check({ ...model, members: [...model.members, ...model.members] }),
    ).toEqual([]);
  });

  it('flags a spouse beside a partner, and two spouses', () => {
    expect(r.check(household(['01'], ['53']))).toEqual([
      "member[2] (INS02 '53') is a second spouse or domestic partner in the household, after member[1]",
    ]);
    expect(r.check(household(['01'], ['19'], ['01', '001']))).toEqual([
      "member[3] (INS02 '01') is a second spouse or domestic partner in the household, after member[1]",
    ]);
  });

  it('fails a build that adds a partner beside a spouse', () => {
    const addition = {
      maintenanceType: '021',
      maintenanceReason: '28',
      benefitStatus: 'A',
    } as const;
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 10),
          time: '0930',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber(addition)
        .addDependent({ ...addition, relationship: '01' })
        .addDependent({ ...addition, relationship: '53' })
        .build(),
    ).toThrow(
      "rule 'one-spouse-or-partner' (HCA-4.12 #69 (inferred)) failed: member[2] (INS02 '53') is a second spouse or domestic partner in the household, after member[1]",
    );
  });
});

describe('divorce-ends-a-spouse', () => {
  const r = byId('divorce-ends-a-spouse');

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes a terminated spouse with reason 01', () => {
    const model = withMember({
      subscriber: false,
      relationship: '01',
      maintenanceType: '024',
      maintenanceReason: '01',
    });
    expect(r.check(model)).toEqual([]);
  });

  it('ignores other reasons', () => {
    expect(r.check(withMember({ maintenanceReason: '28' }))).toEqual([]);
  });

  it('flags divorce on a partner, and on a spouse who stays', () => {
    const partner = withMember({
      subscriber: false,
      relationship: '53',
      maintenanceType: '024',
      maintenanceReason: '01',
    });
    expect(r.check(partner)).toEqual([
      "member[0] has INS04 '01' (divorce), but is INS02 '53' with INS03 '024', not a spouse ('01') being terminated ('024')",
    ]);
    const staying = withMember({
      subscriber: false,
      relationship: '01',
      maintenanceType: '001',
      maintenanceReason: '01',
    });
    expect(r.check(staying)).toEqual([
      "member[0] has INS04 '01' (divorce), but is INS02 '01' with INS03 '001', not a spouse ('01') being terminated ('024')",
    ]);
  });

  it('fails a build that sends divorce on the subscriber', () => {
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 10),
          time: '0930',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '001',
          maintenanceReason: '01',
          benefitStatus: 'A',
        })
        .build(),
    ).toThrow(
      "rule 'divorce-ends-a-spouse' (HCA-4.12 #69, #71 (inferred)) failed: member[0] has INS04 '01' (divorce), but is INS02 '18' with INS03 '001', not a spouse ('01') being terminated ('024')",
    );
  });
});

describe('death-date-on-a-death', () => {
  const r = byId('death-date-on-a-death');
  const born = { birthDate: plainDate(1980, 1, 15), gender: 'F' } as const;
  const died = (deathDate: ReturnType<typeof plainDate>, more = {}) =>
    withMember({
      maintenanceType: '024',
      maintenanceReason: '03',
      demographics: born,
      deathDate,
      ...more,
    });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes a death on the file date, and reason 03 without a date', () => {
    expect(r.check(died(plainDate(2026, 12, 10)))).toEqual([]);
    expect(
      r.check(withMember({ maintenanceType: '024', maintenanceReason: '03' })),
    ).toEqual([]);
  });

  it('flags a death date on a member who isn’t terminated for reason 03', () => {
    expect(
      r.check(died(plainDate(2026, 12, 3), { maintenanceReason: '14' })),
    ).toEqual([
      "member[0] died 20261203 (INS12), but has INS03 '024' and INS04 '14', not '024' and '03'",
    ]);
    expect(
      r.check(died(plainDate(2026, 12, 3), { maintenanceType: '001' })),
    ).toEqual([
      "member[0] died 20261203 (INS12), but has INS03 '001' and INS04 '03', not '024' and '03'",
    ]);
  });

  it('flags a death before the birth date or after the file date', () => {
    expect(r.check(died(plainDate(1979, 12, 31)))).toEqual([
      'member[0] died 19791231 (INS12), before being born 19800115',
    ]);
    expect(r.check(died(plainDate(2026, 12, 11)))).toEqual([
      'member[0] died 20261211 (INS12), after the file date 20261210',
    ]);
  });

  it('fails a build that sends a death date on a change', () => {
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 10),
          time: '0930',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          deathDate: plainDate(2026, 12, 3),
        })
        .build(),
    ).toThrow(
      "rule 'death-date-on-a-death' (HCA-4.12 #71, #77, #78 (inferred)) failed: member[0] died 20261203 (INS12), but has INS03 '001' and INS04 'XN', not '024' and '03'",
    );
  });
});

describe('disability-on-a-disabled-member', () => {
  const r = byId('disability-on-a-disabled-member');
  const born = { birthDate: plainDate(2000, 12, 20), gender: 'F' } as const;
  const disabled = (disability: Disability, more: Partial<Member> = {}) =>
    withMember({
      maintenanceType: '001',
      maintenanceReason: '21',
      demographics: born,
      disabled: true,
      disabilities: [disability],
      ...more,
    });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes a permanent disability, a short-term one with an end, and INS10 alone', () => {
    expect(
      r.check(disabled({ type: '3', start: plainDate(2000, 12, 20) })),
    ).toEqual([]);
    expect(
      r.check(
        disabled({
          type: '1',
          start: plainDate(2026, 3, 1),
          end: plainDate(2026, 3, 1),
        }),
      ),
    ).toEqual([]);
    expect(r.check(withMember({ disabled: true }))).toEqual([]);
  });

  it('flags loop 2200 or reason 21 without INS10 Y', () => {
    const start = plainDate(2018, 3, 1);
    expect(
      r.check(disabled({ type: '3', start }, { disabled: false })),
    ).toEqual([
      "member[0] has loop 2200, but INS10 is 'N', not 'Y'",
      "member[0] has INS04 '21' (disability), but INS10 is 'N', not 'Y'",
    ]);
    expect(
      r.check(withMember({ maintenanceType: '001', maintenanceReason: '21' })),
    ).toEqual([
      "member[0] has INS04 '21' (disability), but INS10 is empty, not 'Y'",
    ]);
  });

  it('flags a DSB01 HCA doesn’t send', () => {
    expect(
      r.check(disabled({ type: '2', start: plainDate(2018, 3, 1) })),
    ).toEqual(["member[0].disability[0] DSB01 is '2', not '1' or '3'"]);
  });

  it('flags a begin before birth, an end before the begin, and an end on a permanent one', () => {
    expect(
      r.check(disabled({ type: '3', start: plainDate(2000, 12, 19) })),
    ).toEqual([
      'member[0].disability[0] begins 20001219 (DTP*360), before the member is born 20001220',
    ]);
    expect(
      r.check(
        disabled({
          type: '1',
          start: plainDate(2026, 3, 1),
          end: plainDate(2026, 2, 28),
        }),
      ),
    ).toEqual([
      'member[0].disability[0] ends 20260228 (DTP*361), before it begins 20260301',
    ]);
    expect(
      r.check(
        disabled({
          type: '3',
          start: plainDate(2026, 3, 1),
          end: plainDate(2026, 9, 30),
        }),
      ),
    ).toEqual([
      "member[0].disability[0] is permanent (DSB01 '3'), but ends 20260930 (DTP*361)",
    ]);
  });

  it('fails a build that sends loop 2200 without INS10', () => {
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 10),
          time: '0930',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          disabilities: [{ type: '3', start: plainDate(2018, 3, 1) }],
        })
        .build(),
    ).toThrow(
      "rule 'disability-on-a-disabled-member' (HCA-4.12 #76, #181, #185 (inferred)) failed: member[0] has loop 2200, but INS10 is empty, not 'Y'",
    );
  });
});

describe('cobra-eligibility-type', () => {
  const r = byId('cobra-eligibility-type');
  const cobra = (more: Partial<Member>) =>
    withMember({ maintenanceType: '001', maintenanceReason: '09', ...more });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes reason 09 with eligibility type C, and other reasons with any REF*1L', () => {
    expect(r.check(cobra({ groupNumber: 'CZZZZZZ F' }))).toEqual([]);
    expect(r.check(withMember({ groupNumber: 'EDIGAMI-GROUP-1' }))).toEqual([]);
  });

  it('flags reason 09 without REF*1L or with another eligibility type', () => {
    const model = cobra({});
    const [{ groupNumber: _, ...noRef1l }] = model.members as [Member];
    expect(r.check({ ...model, members: [noRef1l] })).toEqual([
      "member[0] has INS04 '09' (COBRA), but no REF*1L",
    ]);
    expect(r.check(cobra({ groupNumber: 'RZZZZZZ F' }))).toEqual([
      "member[0] has INS04 '09' (COBRA), but REF*1L begins 'R', not 'C'",
    ]);
  });

  it('fails a build that sends reason 09 with the default group number', () => {
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 11),
          time: '1100',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '001',
          maintenanceReason: '09',
          benefitStatus: 'A',
        })
        .build(),
    ).toThrow(
      "rule 'cobra-eligibility-type' (HCA-4.12 #71, #87 (inferred)) failed: member[0] has INS04 '09' (COBRA), but REF*1L begins 'E', not 'C'",
    );
  });
});

describe('retiree-eligibility-type', () => {
  const r = byId('retiree-eligibility-type');
  const retiring = (more: Partial<Member>) =>
    withMember({
      maintenanceType: '001',
      maintenanceReason: '04',
      groupNumber: 'RZZZZZZ M',
      retirementDate: plainDate(2026, 12, 31),
      ...more,
    });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes a retiring subscriber, and other reasons without DTP*286', () => {
    expect(r.check(retiring({}))).toEqual([]);
    expect(r.check(withMember({}))).toEqual([]);
  });

  it('flags reason 04 without eligibility type R or DTP*286', () => {
    const model = retiring({});
    const [{ groupNumber: _g, retirementDate: _r, ...bare }] =
      model.members as [Member];
    expect(r.check({ ...model, members: [bare] })).toEqual([
      "member[0] has INS04 '04' (retirement), but no REF*1L",
      "member[0] has INS04 '04' (retirement), but no DTP*286",
    ]);
    expect(r.check(retiring({ groupNumber: 'CZZZZZZ M' }))).toEqual([
      "member[0] has INS04 '04' (retirement), but REF*1L begins 'C', not 'R'",
    ]);
  });

  it('flags reason 04 or DTP*286 on a dependent', () => {
    expect(
      r.check(retiring({ subscriber: false, relationship: '01' })),
    ).toEqual([
      'member[0] has DTP*286 (retirement), but is not the subscriber',
      "member[0] has INS04 '04' (retirement), but is not the subscriber",
    ]);
  });

  it('fails a build that sends reason 04 with the default group number', () => {
    expect(() =>
      new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 1 })
        .file({
          asOf: plainDate(2026, 12, 14),
          time: '1100',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '001',
          maintenanceReason: '04',
          benefitStatus: 'A',
          retirementDate: plainDate(2026, 12, 31),
        })
        .build(),
    ).toThrow(
      "rule 'retiree-eligibility-type' (HCA-4.12 #71, #87, #110 (inferred)) failed: member[0] has INS04 '04' (retirement), but REF*1L begins 'E', not 'R'",
    );
  });
});

describe('medicare-plan-code', () => {
  const r = byId('medicare-plan-code');
  const medicare: Partial<Member> = {
    medicarePlan: 'C',
    medicareClaimNumber: '900150015A',
    medicareStart: plainDate(2026, 11, 1),
  };

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes INS06 with REF*F6 and DTP*338, and a member with none of them', () => {
    for (const plan of ['A', 'B', 'C'] as const) {
      expect(r.check(withMember({ ...medicare, medicarePlan: plan }))).toEqual(
        [],
      );
    }
    expect(r.check(withMember({}))).toEqual([]);
  });

  it('flags INS06 without REF*F6 or DTP*338', () => {
    expect(r.check(withMember({ medicarePlan: 'B' }))).toEqual([
      "member[0] has INS06 'B', but no REF*F6",
      "member[0] has INS06 'B', but no DTP*338",
    ]);
  });

  it('flags REF*F6 or DTP*338 without INS06', () => {
    const { medicarePlan: _, ...noPlan } = medicare;
    expect(r.check(withMember(noPlan))).toEqual([
      'member[0] has REF*F6, but no INS06',
      'member[0] has DTP*338, but no INS06',
    ]);
  });

  it('flags a plan code other than A, B or C', () => {
    expect(
      r.check(withMember({ ...medicare, medicarePlan: 'D' as 'A' })),
    ).toEqual(["member[0] has INS06 'D', not 'A', 'B' or 'C'"]);
  });
});

describe('signature-date-for-kaiser-and-medicare', () => {
  const r = byId('signature-date-for-kaiser-and-medicare');
  const signed = { signatureDate: plainDate(2026, 11, 20) };
  const toPayer = (model: Enrollment834, id: string): Enrollment834 => ({
    ...model,
    payer: { ...model.payer, id },
  });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes DTP*300 to UHC Medicare Advantage, Kaiser WA and NW, and UMP, and any payer without it', () => {
    for (const k of [uhcMedicare, kpWa, kpNw, ump]) {
      expect(
        r.check(toPayer(withMember({}, signed), k.values.payerId?.value ?? '')),
      ).toEqual([]);
    }
    expect(r.check(withMember({}))).toEqual([]);
  });

  it('flags DTP*300 to another payer', () => {
    const model = toPayer(withMember({}, signed), 'EDIGAMI-DELTA');
    expect(r.check(model)).toEqual([
      "member[0].coverage[0] has DTP*300, but the payer is 'EDIGAMI-DELTA', not UnitedHealthcare Medicare Advantage, Kaiser WA, Kaiser NW or UMP",
    ]);
  });

  it('fails a build that sends DTP*300 to deltaCare', () => {
    expect(() =>
      new Transaction834Builder(
        { sender: hcaPebb, receiver: deltaCare },
        { seed: 1 },
      )
        .file({
          asOf: plainDate(2026, 12, 12),
          time: '1100',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber(
          {
            maintenanceType: '021',
            maintenanceReason: '28',
            benefitStatus: 'A',
          },
          (m) =>
            m.addCoverage({
              maintenanceType: '021',
              coverageLevel: 'EMP',
              start: plainDate(2027, 1, 1),
              ...signed,
            }),
        )
        .build(),
    ).toThrow(
      /rule 'signature-date-for-kaiser-and-medicare' \(HCA-4\.12 #202\) failed: member\[0\]\.coverage\[0\] has DTP\*300, but the payer is 'EDIGAMI-DELTA', not UnitedHealthcare/,
    );
  });
});

describe('medicare-part-d-for-ump', () => {
  const r = byId('medicare-part-d-for-ump');
  const partD = {
    medicarePartD: { enrolled: true, date: plainDate(2027, 1, 1) },
  } as const;
  const toPayer = (model: Enrollment834, id: string): Enrollment834 => ({
    ...model,
    payer: { ...model.payer, id },
  });

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes loop 2700 to UMP, and any payer without it', () => {
    expect(r.check(toPayer(withMember(partD), 'EDIGAMI-UMP'))).toEqual([]);
    expect(r.check(toPayer(withMember({}), 'EDIGAMI-DELTA'))).toEqual([]);
  });

  it('flags loop 2700 to another payer', () => {
    expect(r.check(toPayer(withMember(partD), 'EDIGAMI-UHC'))).toEqual([
      "member[0] has loop 2700, but the payer is 'EDIGAMI-UHC', not UMP",
    ]);
  });
});

describe('medicare-part-d-on-a-medicare-member', () => {
  const r = byId('medicare-part-d-on-a-medicare-member');
  const medicare = {
    medicarePlan: 'C',
    medicareClaimNumber: '900150015A',
    medicareStart: plainDate(2026, 11, 1),
  } as const;
  const date = plainDate(2027, 1, 1);

  it('applies to hcaPebb only', () => {
    expect(r.senders).toEqual(['hcaPebb']);
  });

  it('passes Part D on a Medicare member, with the date for Y only', () => {
    expect(
      r.check(
        withMember({ ...medicare, medicarePartD: { enrolled: true, date } }),
      ),
    ).toEqual([]);
    expect(
      r.check(withMember({ ...medicare, medicarePartD: { enrolled: false } })),
    ).toEqual([]);
    expect(r.check(withMember({}))).toEqual([]);
  });

  it('flags Part D on a member without INS06', () => {
    expect(
      r.check(withMember({ medicarePartD: { enrolled: true, date } })),
    ).toEqual(['member[0] has loop 2700, but no INS06']);
  });

  it('flags indicator Y without a date, and N with one', () => {
    expect(
      r.check(withMember({ ...medicare, medicarePartD: { enrolled: true } })),
    ).toEqual([
      "member[0] has Medicare Part D indicator 'Y', but no Part D date (DTP*007)",
    ]);
    expect(
      r.check(
        withMember({ ...medicare, medicarePartD: { enrolled: false, date } }),
      ),
    ).toEqual([
      "member[0] has Medicare Part D indicator 'N', but a Part D date (DTP*007)",
    ]);
  });
});
