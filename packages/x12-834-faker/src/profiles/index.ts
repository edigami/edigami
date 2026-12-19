// The profile registry. `receivers` lists every receiver profile, so the
// combination check (combinations.ts) can build each scenario against every
// carrier of its sender. `senders` lists every sender profile, for the
// generated reference/profiles.md.
import { apex } from './apex.ts';
import { apexGroup } from './apex-group.ts';
import { bci } from './bci.ts';
import { bciGroup } from './bci-group.ts';
import { davisVision } from './davis-vision.ts';
import { deltaCare } from './delta-care.ts';
import { eyeMed } from './eye-med.ts';
import { hcaPebb } from './hca-pebb.ts';
import { ihcp } from './ihcp.ts';
import { ihcpHip } from './ihcp-hip.ts';
import { kpNw } from './kp-nw.ts';
import { kpWa } from './kp-wa.ts';
import { metLifeVision } from './met-life-vision.ts';
import { premera } from './premera.ts';
import type { ReceiverProfile, SenderProfile } from './profile.ts';
import { udp } from './udp.ts';
import { uhcMedicare } from './uhc-medicare.ts';
import { ump } from './ump.ts';
import { wahbe } from './wahbe.ts';
import { wahbeHealth } from './wahbe-health.ts';
import { willamette } from './willamette.ts';

/** Every receiver profile, the thin slice's one carrier per line first. */
export const receivers: readonly ReceiverProfile[] = [
  ump,
  deltaCare,
  eyeMed,
  udp,
  willamette,
  davisVision,
  metLifeVision,
  kpWa,
  kpNw,
  premera,
  uhcMedicare,
  wahbeHealth,
  ihcpHip,
  bci,
  apex,
];

/** Every sender profile. */
export const senders: readonly SenderProfile[] = [
  hcaPebb,
  wahbe,
  ihcp,
  bciGroup,
  apexGroup,
];
