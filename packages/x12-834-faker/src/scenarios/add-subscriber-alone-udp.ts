// "Add a subscriber alone" for the Uniform Dental Plan: the scenario's one
// committed combination for `udp` (G3, combinations.ts). UDP gets a REF*38
// master policy number in every file (HCA-4.12 #43–45), so its build differs
// from `ump`'s in more than the carrier's identity. The difference is a
// carrier constant, so this one fixture shows it for every scenario.
//
// The member, dates and coverage are the same as add-subscriber-alone's.
// Line and plan come from the receiver: DEN and the Uniform Dental Plan.
import { udp } from '../profiles/udp.ts';
import { type Scenario, scenario } from '../scenario.ts';
import {
  addSubscriberAloneMeta,
  defineAddSubscriberAlone,
} from './add-subscriber-alone.ts';

/** "Add a subscriber alone", sent by `hcaPebb` to `udp`. */
export const addSubscriberAloneUdp: Scenario = scenario(
  {
    ...addSubscriberAloneMeta,
    id: 'add-subscriber-alone-udp',
    description:
      'One employee enrolls in the Uniform Dental Plan with no dependents, in a changes-only file; UDP gets a master policy number (REF*38).',
    tags: [...addSubscriberAloneMeta.tags, 'master-policy'],
    profiles: { ...addSubscriberAloneMeta.profiles, receiver: udp },
    combinationOf: 'add-subscriber-alone',
  },
  defineAddSubscriberAlone,
);
