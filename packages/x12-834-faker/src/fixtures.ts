// Every file `pnpm fixtures` writes. A scenario registry replaces this list
// once the builder exists.
import type { Fixture } from './fixture.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';

/** Builds every fixture. Pure: the same files every time, nothing written. */
export function fixtures(): Fixture[] {
  return [addSubscriberAlone()];
}
