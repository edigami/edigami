// The scenario registry: every scenario `pnpm fixtures` writes, in order.
// Add a new scenario here.
import type { Scenario } from '../scenario.ts';
import { addSubscriberAlone } from './add-subscriber-alone.ts';

/** Every registered scenario. */
export const scenarios: readonly Scenario[] = [addSubscriberAlone];
