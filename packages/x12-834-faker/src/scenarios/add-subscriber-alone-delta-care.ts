// "Add a subscriber alone" for DeltaCare: the scenario's one committed
// combination for `deltaCare` (G3, combinations.ts). DeltaCare gets a REF*38
// master policy number in every file (HCA-4.12 #43–45), so its build
// differs from `ump`'s in more than the carrier's identity. The difference
// is a carrier constant, so this one fixture shows it for every scenario.
//
// The member, dates and coverage are the same as add-subscriber-alone's.
// Line and plan come from the receiver: DEN and DeltaCare.
import { deltaCare } from '../profiles/delta-care.ts';
import { type Scenario, scenario } from '../scenario.ts';
import {
  addSubscriberAloneMeta,
  defineAddSubscriberAlone,
} from './add-subscriber-alone.ts';

/** "Add a subscriber alone", sent by `hcaPebb` to `deltaCare`. */
export const addSubscriberAloneDeltaCare: Scenario = scenario(
  {
    ...addSubscriberAloneMeta,
    id: 'add-subscriber-alone-delta-care',
    description:
      'One employee enrolls in a dental plan with no dependents, in a changes-only file; DeltaCare gets a master policy number (REF*38).',
    tags: [...addSubscriberAloneMeta.tags, 'master-policy'],
    profiles: { ...addSubscriberAloneMeta.profiles, receiver: deltaCare },
    combinationOf: 'add-subscriber-alone',
  },
  defineAddSubscriberAlone,
);
