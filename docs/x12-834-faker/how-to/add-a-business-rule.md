# Add a business rule

A [business rule](../concepts/glossary.md#business-rule) is a check that neither X12 syntax nor pyx12 can make: what the codes in a file mean together ([Level 3](../concepts/correctness-levels.md#level-3-business-meaning)). Each one is code with a [citation](../concepts/glossary.md#citation). This guide adds "INS01 and INS02 agree".

## 1. Find the rule in the guide

A rule needs a source: the guide row that states it, such as `HCA-4.12 #68, #69` for INS01 and INS02. If the guide only implies it, add `(inferred)`. If you can't cite it, it isn't a rule.

## 2. Write it

Add a `rule(...)` call at the end of `rules` in `packages/x12-834-faker/src/rules.ts`:

```ts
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
```

- The id is kebab case and never changes once it is committed: tests, docs and error messages use it.
- `description` is one plain sentence: what must hold, with the X12 element names.
- `senders` limits the rule to files from those sender profiles. Leave it out for a rule every sender follows.
- `check` gets the built model and returns one message per problem, each naming the member or coverage, such as `member[1]`. An empty list means the model passes.

## 3. Test it

Add tests to `rules.test.ts`: one model that passes, and one that breaks the rule and gets the message you expect. `pnpm test` also builds every registered scenario with the new rule; a scenario that breaks it is wrong, or the rule is.

## 4. Update the reference

```sh
pnpm fixtures
```

This regenerates [the rules reference](../reference/rules.md). Commit it with the rule: CI fails if it is out of date.

The example above is `packages/x12-834-faker/src/examples/subscriber-is-self.ts`. A test runs it on every registered scenario and on a model that breaks it.
