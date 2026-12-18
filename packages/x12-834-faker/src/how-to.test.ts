// The how-to guides' examples (RFC 00002, decision 13: code examples in
// how-to guides run in CI). Each guide shows a file from examples/ byte for
// byte (docs.test.ts); these tests check that the file does what the guide
// says.
import { describe, expect, it } from 'vitest';
import { crossChecks } from './cross-checks/index.ts';
import {
  envelopeCases,
  envelopeInvalidFixtures,
  envelopeSegments,
} from './envelope-fixtures.ts';
import { addDomesticPartner } from './examples/add-domestic-partner.ts';
import { citations } from './examples/citations.ts';
import { davisVision } from './examples/davis-vision.ts';
import { seCountTwoTooFew } from './examples/se-count-two-too-few.ts';
import { subscriberIsSelf } from './examples/subscriber-is-self.ts';
import type { Enrollment834 } from './model.ts';
import { base } from './profiles/base.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { receivers } from './profiles/index.ts';
import { resolveProfile } from './profiles/profile.ts';
import { render834 } from './render.ts';
import { checkRules, RuleViolationError, rules } from './rules.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';
import { scenarios } from './scenarios/index.ts';
import { defaultDelimiters, linePerSegment } from './segment.ts';
import { serialize } from './serialize.ts';

function x12Of(model: Enrollment834): string {
  return serialize(render834(model), defaultDelimiters, linePerSegment);
}

describe('how-to: add a scenario', () => {
  const x12 = x12Of(addDomesticPartner.build());

  it('adds the partner with INS02 53 and moves the family to ESP', () => {
    expect(x12).toContain('INS*Y*18*001*XN*A***AC~');
    expect(x12).toContain('INS*N*53*021*28*A~');
    expect(
      x12.match(/^HD\*\d{3}\*\*HLT\*EDIGAMI-UMP-CLASSIC\*ESP~$/gm),
    ).toHaveLength(2);
  });

  it('builds the same file every time', () => {
    expect(x12Of(addDomesticPartner.build())).toBe(x12);
  });

  // A carrier whose plans are all for Medicare members (premera) refuses a
  // scenario whose members have no Medicare.
  it('is carrier-neutral: it builds for every receiver of its sender', () => {
    for (const r of receivers.filter(
      (x) => x.sender === 'hcaPebb' && !x.plans.every((p) => p.medicare),
    )) {
      expect(() => addDomesticPartner.build(0, r)).not.toThrow();
    }
  });
});

describe('how-to: add a receiver profile', () => {
  it('resolves its values from the receiver layer, with citations', () => {
    const resolved = resolveProfile({
      base,
      sender: hcaPebb,
      receiver: davisVision,
    });
    expect(resolved.values.receiverId).toBe('EDIGAMI-DAVIS');
    expect(resolved.provenance.payerId).toEqual({
      layer: 'receiver',
      profile: 'davisVision',
      source: 'HCA-4.12 #64 (placeholder)',
    });
  });

  it('builds a registered scenario as vision coverage', () => {
    const x12 = x12Of(addSubscriberAlone.build(0, davisVision));
    expect(x12).toContain('HD*021**VIS*EDIGAMI-DAVIS*EMP~');
  });

  it('uses only placeholder IDs', () => {
    const ids = [
      ...Object.values(davisVision.values).map((v) => String(v.value)),
      ...davisVision.plans.map((p) => p.code),
    ];
    for (const id of ids) {
      expect(id).toMatch(/^EDIGAMI-/);
    }
  });
});

describe('how-to: add a business rule', () => {
  const models = [...scenarios, ...crossChecks].map((s) => s.build());

  it('passes on every registered scenario and cross-check', () => {
    for (const model of models) {
      expect(subscriberIsSelf.check(model)).toEqual([]);
    }
  });

  it('fails a dependent sent as self, naming the rule and its source', () => {
    const model = addDomesticPartner.build();
    const broken: Enrollment834 = {
      ...model,
      members: model.members.map((m) =>
        m.subscriber ? m : { ...m, relationship: '18' },
      ),
    };
    expect(subscriberIsSelf.check(broken)).toEqual([
      "member[1] is a dependent, but INS02 is '18'",
    ]);
    expect(() => checkRules(broken, 'hcaPebb', [subscriberIsSelf])).toThrow(
      RuleViolationError,
    );
    expect(() => checkRules(broken, 'hcaPebb', [subscriberIsSelf])).toThrow(
      "rule 'subscriber-is-self' (HCA-4.12 #68, #69) failed",
    );
    expect(() =>
      checkRules(broken, 'otherSender', [subscriberIsSelf]),
    ).not.toThrow();
  });

  it('has an id no registered rule uses', () => {
    expect(rules.map((r) => r.id)).not.toContain(subscriberIsSelf.id);
  });
});

describe('how-to: support a newer guide', () => {
  const found = citations('HCA-4.12');

  it('lists profile values, plans and rules that cite the guide', () => {
    const where = found.map((c) => c.where);
    expect(where).toEqual(
      expect.arrayContaining([
        'hcaPebb.senderId',
        'ump.lines',
        'ump.plans[0]',
        'eyeMed.payerId',
        'rule audit-uses-030-xn',
      ]),
    );
    for (const c of found) {
      expect(c.source.startsWith('HCA-4.12')).toBe(true);
    }
  });

  it('lists every rule but the ones without a citation of the guide', () => {
    const cited = rules.filter((r) => r.source.startsWith('HCA-4.12'));
    expect(found.filter((c) => c.where.startsWith('rule '))).toHaveLength(
      cited.length,
    );
  });

  it('lists the values of every sender, not only HCA', () => {
    expect(citations('WAHBE-2025').map((c) => c.where)).toContain(
      'wahbe.sponsorIdQualifier',
    );
  });

  it('finds nothing for a guide no one cites', () => {
    expect(citations('HCA-9.99')).toEqual([]);
  });
});

describe('how-to: make an invalid fixture', () => {
  const [x12, errorJson] = envelopeInvalidFixtures(seCountTwoTooFew);

  it('writes the file and its .error.json to the envelope invalid folder', () => {
    expect(x12.path).toBe(
      'fixtures/x12/envelope/invalid/se-count-two-too-few-crlf.x12',
    );
    expect(errorJson.path).toBe(
      'fixtures/x12/envelope/invalid/se-count-two-too-few-crlf.error.json',
    );
  });

  it('records SE01 two below the right count', () => {
    const { error } = JSON.parse(errorJson.content);
    expect(error.kind).toBe('se-count-mismatch');
    expect(error.actual).toBe(error.expected - 2);
    expect(x12.content).toContain(`\r\nSE*${error.actual}*`);
  });

  it('breaks a case that exists', () => {
    const baseCase = envelopeCases.find((c) => c.id === seCountTwoTooFew.base);
    expect(baseCase).toBeDefined();
    expect(
      envelopeSegments(baseCase as NonNullable<typeof baseCase>).length,
    ).toBeGreaterThan(0);
  });
});
