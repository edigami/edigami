// Every file `pnpm fixtures` writes: one per registered scenario.
import type { Fixture } from './fixture.ts';
import { render834 } from './render.ts';
import type { Scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';
import { defaultDelimiters, linePerSegment } from './segment.ts';
import { serialize } from './serialize.ts';

/** The fixture file for one valid scenario. */
export function scenarioFixture(scenario: Scenario): Fixture {
  return {
    path: `fixtures/x12/834/005010X220A1/valid/${scenario.id}.x12`,
    content: serialize(
      render834(scenario.build()),
      defaultDelimiters,
      linePerSegment,
    ),
  };
}

/** Builds every fixture. Pure: the same files every time, nothing written. */
export function fixtures(): Fixture[] {
  return scenarios.map(scenarioFixture);
}
