// A business rule: INS01 and INS02 agree. Copy the `rule(...)` call to the
// end of the `rules` list in rules.ts to register it.
import { type Rule, rule } from '../rules.ts';

/** The INS02 codes HCA allows for a dependent (HCA-4.12 #69). */
const dependentRelationships = ['01', '19', '10', '53'];

export const subscriberIsSelf: Rule = rule(
  'subscriber-is-self',
  {
    source: 'HCA-4.12 #68, #69',
    description:
      'The subscriber (INS01 `Y`) has INS02 `18` (self); a dependent (INS01 `N`) has INS02 `01`, `19`, `10` or `53`.',
    senders: ['hcaPebb'],
  },
  (model) => {
    const problems: string[] = [];
    model.members.forEach((m, i) => {
      const at = `member[${i}]`;
      if (m.subscriber && m.relationship !== '18') {
        problems.push(
          `${at} is the subscriber, but INS02 is '${m.relationship}', not '18'`,
        );
      } else if (
        !m.subscriber &&
        !dependentRelationships.includes(m.relationship)
      ) {
        problems.push(`${at} is a dependent, but INS02 is '${m.relationship}'`);
      }
    });
    return problems;
  },
);
