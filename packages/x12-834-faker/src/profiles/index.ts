// The profile registry. `receivers` lists every receiver profile, so the
// combination check (combinations.ts) can build each scenario against every
// carrier of its sender.
import { deltaCare } from './delta-care.ts';
import { eyeMed } from './eye-med.ts';
import type { ReceiverProfile } from './profile.ts';
import { udp } from './udp.ts';
import { ump } from './ump.ts';
import { willamette } from './willamette.ts';

/** Every receiver profile, the thin slice's one carrier per line first. */
export const receivers: readonly ReceiverProfile[] = [
  ump,
  deltaCare,
  eyeMed,
  udp,
  willamette,
];
