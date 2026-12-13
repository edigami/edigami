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
// Refined in step 1 of the employer-carriers plan: some differences are the
// carrier's constants, the same in every file the carrier gets, such as
// the REF*38 master policy numbers of DeltaCare, UDP and UMP. One committed
// fixture shows such a difference; repeating it for every scenario would add
// files but no case.
// So a build that differs only in the carrier's constants is
// `carrier-constant`, and the registry test asks for exactly one committed
// combination per carrier that has constants and receives no scenario of
// its own, and at most one for a carrier that does. The safeguard: a value counts
// as a constant only while the file carries exactly the receiver profile's
// value. If a scenario pins another value, the build is `differs` again and
// must be committed. A constant may depend on the kind of file the profile
// itself declares: UnitedHealthcare's REF*38 is one number for changes and
// another for the full file (`PolicyNumberByFile`), and either counts as the
// carrier's constant in a file of its kind.
//
// Refined in step 18a: the scenario's own receiver can have constants too
// (UMP's REF*38). They come out of the reference build, so a carrier
// without constants still compares `same`, and the own receiver's fixtures
// already show its constants: it needs no combination for them. One
// committed before the carrier had a scenario of its own may stay: UDP's
// add-subscriber-alone-udp predates all-at-once-dental (step 19).
//
// The carrier's constants today:
//
// - REF*38 (`masterPolicyNumber`, `header.policyNumber`)
//
// A scenario that pins a line or plan the carrier doesn't offer isn't built
// for that carrier: the builder refuses it (`CoverageRefusedError`).
import { CoverageRefusedError } from './builder.ts';
import type { Enrollment834 } from './model.ts';
import { policyNumberFor, type ReceiverProfile } from './profiles/profile.ts';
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

/**
 * The model with the receiver's constants taken out: each value that is
 * exactly what the receiver profile sends in every file. A value that
 * differs from the profile's stays, so it still counts as a difference.
 */
export function withoutCarrierConstants(
  model: Enrollment834,
  receiver: ReceiverProfile,
): Enrollment834 {
  const policy = policyNumberFor(
    receiver.values.masterPolicyNumber?.value,
    model.header.action,
  );
  if (policy === undefined || model.header.policyNumber !== policy) {
    return model;
  }
  const { policyNumber: _constant, ...header } = model.header;
  return { ...model, header };
}

/** Whether the receiver profile sets any of the carrier's constants. */
export function hasCarrierConstants(receiver: ReceiverProfile): boolean {
  return receiver.values.masterPolicyNumber?.value !== undefined;
}

/** One scenario built for one carrier. */
export interface Combination {
  /** The receiver profile's name. */
  readonly receiver: string;
  /**
   * `same`: differs from the scenario's own build only in the carrier's
   * identity. `carrier-constant`: differs in the identity and in the
   * carrier's constants, nothing else. `differs`: differs in more.
   * `refused`: the scenario pins a line or plan this carrier doesn't offer.
   */
  readonly outcome: 'same' | 'carrier-constant' | 'differs' | 'refused';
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
  // The own receiver's constants come out of the reference: a carrier
  // without constants then compares `same`, not `carrier-constant`.
  const reference = JSON.stringify(
    withoutCarrier(withoutCarrierConstants(scenario.build(), own)),
  );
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
      if (JSON.stringify(withoutCarrier(model)) === reference) {
        return { receiver: r.name, outcome: 'same' };
      }
      const loose = JSON.stringify(
        withoutCarrier(withoutCarrierConstants(model, r)),
      );
      return {
        receiver: r.name,
        outcome: loose === reference ? 'carrier-constant' : 'differs',
      };
    });
}
