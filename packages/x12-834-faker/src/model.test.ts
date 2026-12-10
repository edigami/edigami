import { describe, expect, it } from 'vitest';
import { plainDate } from './dates.ts';
import type { Enrollment834 } from './model.ts';
import { addSubscriberAloneModel } from './scenarios/add-subscriber-alone.ts';

// Every optional field filled in, so the round trip covers all of them.
const full: Enrollment834 = {
  ...addSubscriberAloneModel,
  members: addSubscriberAloneModel.members.map((member) => ({
    ...member,
    name: { ...member.name, middle: 'Q' },
    address: {
      lines: ['100 TEST ST', 'APT 1'],
      city: 'OLYMPIA',
      state: 'WA',
      zip: '98501',
    },
    coverages: member.coverages.map((coverage) => ({
      ...coverage,
      end: plainDate(2027, 12, 31),
    })),
  })),
};

describe('domain model', () => {
  it.each([
    ['add a subscriber alone', addSubscriberAloneModel],
    ['every optional field', full],
  ])('survives a JSON round trip: %s', (_, model) => {
    // toStrictEqual also fails on a property that is present but undefined,
    // which JSON.stringify would drop.
    expect(JSON.parse(JSON.stringify(model))).toStrictEqual(model);
  });
});
