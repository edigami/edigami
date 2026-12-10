// Combinations (RFC 00002, decision 8; plan gap G3): each scenario is built
// for every carrier of its sender, and a combination is committed only if it
// actually differs.
//
// G3, decided: two builds of one scenario actually differ when their models
// still differ after the carrier's identity is taken out. The carrier's
// identity is:
//
// - ISA08 and GS03 (`receiverId`, `groupReceiverCode`)
// - 1000B N102 and N104 (the payer's name and ID)
// - each coverage's HD03 and HD04 (line of business and plan)
//
// A parser reads those the same way for every carrier, so a fixture per
// carrier would add bytes but no case. Anything else that differs (a segment
// one carrier gets and another doesn't, a different code or default) is a
// new case: commit it as its own scenario, with `combinationOf` naming the
// scenario it repeats. combinations.test.ts fails while one isn't committed.
//
// A scenario that pins a line or plan the carrier doesn't offer isn't built
// for that carrier: the builder refuses it (`CoverageRefusedError`).
import { CoverageRefusedError } from './builder.ts';
import type { Enrollment834 } from './model.ts';
import type { ReceiverProfile } from './profiles/profile.ts';
import type { Scenario } from './scenario.ts';

/** What stands in for the carrier's identity in `withoutCarrier()`. */
export const carrierPlaceholder = '<carrier>';

/**
 * The model with the carrier's identity (G3) replaced by a placeholder. Not
 * an `Enrollment834` any more: HD03 holds the placeholder too.
 */
export function withoutCarrier(model: Enrollment834): unknown {
  const c = carrierPlaceholder;
  return {
    ...model,
    interchange: { ...model.interchange, receiverId: c, groupReceiverCode: c },
    payer: { ...model.payer, name: c, id: c },
    members: model.members.map((m) => ({
      ...m,
      coverages: m.coverages.map((cov) => ({
        ...cov,
        insuranceLine: c,
        plan: c,
      })),
    })),
  };
}

/** One scenario built for one carrier. */
export interface Combination {
  /** The receiver profile's name. */
  readonly receiver: string;
  /**
   * `same`: differs from the scenario's own build only in the carrier's
   * identity. `differs`: differs in more. `refused`: the scenario pins a
   * line or plan this carrier doesn't offer.
   */
  readonly outcome: 'same' | 'differs' | 'refused';
}

/**
 * Builds `scenario` for each receiver of its sender other than its own, and
 * says how each build compares with the scenario's own.
 */
export function combinations(
  scenario: Scenario,
  receivers: readonly ReceiverProfile[],
): Combination[] {
  const { sender, receiver: own } = scenario.profiles;
  const reference = JSON.stringify(withoutCarrier(scenario.build()));
  return receivers
    .filter((r) => r.sender === sender.name && r.name !== own.name)
    .map((r): Combination => {
      let model: Enrollment834;
      try {
        model = scenario.build(undefined, r);
      } catch (e) {
        if (e instanceof CoverageRefusedError) {
          return { receiver: r.name, outcome: 'refused' };
        }
        throw e;
      }
      const same = JSON.stringify(withoutCarrier(model)) === reference;
      return { receiver: r.name, outcome: same ? 'same' : 'differs' };
    });
}
