// The `.truth.json` sidecar (RFC 00002, decision 9): the model a scenario
// built, with the scenario's id, seed and profiles. Parser tests compare
// against it, so its shape is a contract (gap G6): `schemaVersion` changes
// whenever a change to it would break a reader, and `Truth834` is the type a
// reader can import.
import type { Enrollment834 } from './model.ts';
import type { ProfileValues } from './profiles/profile.ts';
import type { Scenario } from './scenario.ts';

/** The current `.truth.json` schema version. */
export const truthSchemaVersion = 1;

/** What a `.truth.json` file holds. Every value is JSON-safe. */
export interface Truth834 {
  /** Bumped when a change to this shape would break a reader. */
  readonly schemaVersion: typeof truthSchemaVersion;
  /** The scenario the fixture was built from. */
  readonly scenario: {
    readonly id: string;
    readonly description: string;
    readonly tags: readonly string[];
  };
  /** The seed the model was built with. */
  readonly seed: number;
  /** The profiles by name, and the values the scenario pinned (`{}` for none). */
  readonly profiles: {
    readonly sender: string;
    readonly receiver: string;
    readonly overrides: Partial<ProfileValues>;
  };
  /** The model `.build()` returned. */
  readonly model: Enrollment834;
}

/** The truth for one scenario. `model` defaults to a fresh `scenario.build()`. */
export function truthOf(
  scenario: Scenario,
  model: Enrollment834 = scenario.build(),
): Truth834 {
  return {
    schemaVersion: truthSchemaVersion,
    scenario: {
      id: scenario.id,
      description: scenario.description,
      tags: scenario.tags,
    },
    seed: scenario.seed,
    profiles: {
      sender: scenario.profiles.sender.name,
      receiver: scenario.profiles.receiver.name,
      overrides: scenario.profiles.overrides ?? {},
    },
    model,
  };
}

/** The file content: two-space JSON with a final newline. */
export function formatTruth(truth: Truth834): string {
  return `${JSON.stringify(truth, null, 2)}\n`;
}
