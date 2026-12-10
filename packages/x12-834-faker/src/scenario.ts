// Scenarios (RFC 00002, decision 5): `scenario({ id, description, tags,
// profiles }, b => …)` registers what a fixture shows, so the CLI, and later
// `SOURCES.md` and coverage reports, can work from the list in
// scenarios/index.ts. The profiles are part of the metadata, so a truth file
// can record them (decision 9).
import { type BuilderProfiles, Transaction834Builder } from './builder.ts';
import type { Enrollment834 } from './model.ts';
import type { ReceiverProfile } from './profiles/profile.ts';

/** What a scenario is, before it is built. */
export interface ScenarioMeta<Sender extends string = string> {
  /** Kebab case; also the fixture's file name. */
  readonly id: string;
  /** One sentence: what happens in the file. */
  readonly description: string;
  readonly tags: readonly string[];
  readonly profiles: BuilderProfiles<Sender>;
  /** The seed the fixture is built with. Default `0`. */
  readonly seed?: number;
  /**
   * The id of the scenario this one repeats for another carrier, because
   * the two actually differ (G3, combinations.ts). Left out for a scenario
   * of its own.
   */
  readonly combinationOf?: string;
}

/** A registered scenario. `build()` returns a new model each call. */
export interface Scenario extends ScenarioMeta {
  readonly seed: number;
  /**
   * Builds the model. `seed` defaults to the scenario's own; the many-seed
   * property tests pass others. `receiver` defaults to the scenario's own;
   * the combination check (combinations.ts) passes the sender's other
   * carriers. Throws if `receiver` belongs to another sender, or if the
   * scenario pins a line or plan the receiver doesn't offer.
   */
  build(seed?: number, receiver?: ReceiverProfile): Enrollment834;
}

/**
 * Defines a scenario. `define` gets a builder for `meta.profiles` and adds
 * the file header and members; `build()` runs it on a fresh builder.
 */
export function scenario<Sender extends string>(
  meta: ScenarioMeta<Sender>,
  define: (b: Transaction834Builder<Sender>) => unknown,
): Scenario {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.id)) {
    throw new Error(`scenario id '${meta.id}' isn't kebab case`);
  }
  const ownSeed = meta.seed ?? 0;
  return {
    ...meta,
    seed: ownSeed,
    build(seed = ownSeed, receiver?: ReceiverProfile): Enrollment834 {
      const profiles =
        receiver === undefined
          ? meta.profiles
          : // resolveProfile() refuses a receiver of another sender.
            { ...meta.profiles, receiver: receiver as ReceiverProfile<Sender> };
      const b = new Transaction834Builder<Sender>(profiles, { seed });
      define(b);
      return b.build();
    },
  };
}
