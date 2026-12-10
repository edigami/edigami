// The cross-check registry (RFC 00002, decision 10C). Each `.x12` file was
// written by hand from the HCA companion guide, without the faker; each
// scenario here builds the same case with every field pinned. `pnpm
// fixtures` writes only their `.truth.json` sidecars and SOURCES.md rows,
// never the `.x12` files, and cross-checks.test.ts compares those files
// with the faker's output byte for byte.
import type { Scenario } from '../scenario.ts';
import { addFamilyDental } from './add-family-dental.ts';
import { auditTwoHouseholds } from './audit-two-households.ts';
import { correctDependentIdentity } from './correct-dependent-identity.ts';
import { terminateVisionInvoluntary } from './terminate-vision-involuntary.ts';

/** Every cross-check, in SOURCES.md order. */
export const crossChecks: readonly Scenario[] = [
  addFamilyDental,
  terminateVisionInvoluntary,
  correctDependentIdentity,
  auditTwoHouseholds,
];
