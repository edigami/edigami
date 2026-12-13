// Retirement for UnitedHealthcare's Medicare Advantage plans: the scenario's
// one committed combination for `uhcMedicare` (G3, combinations.ts).
// UnitedHealthcare gets a REF*38 master policy number that depends on the
// kind of file (HCA-4.12 #45); this changes-only file carries the one for
// changes. The difference from `ump`'s build is a carrier constant, so this
// one fixture shows it for every scenario.
//
// UnitedHealthcare's plans are for Medicare members only, so its fixture is
// a Medicare scenario: the member, dates and coverage are the same as
// change-subscriber-retire's. Line and plan come from the receiver: HLT and
// the MAPD Balance plan.
import { uhcMedicare } from '../profiles/uhc-medicare.ts';
import { type Scenario, scenario } from '../scenario.ts';
import {
  changeSubscriberRetireMeta,
  defineChangeSubscriberRetire,
} from './change-subscriber-retire.ts';

/** Retirement, sent by `hcaPebb` to `uhcMedicare`. */
export const changeSubscriberRetireUhcMedicare: Scenario = scenario(
  {
    ...changeSubscriberRetireMeta,
    id: 'change-subscriber-retire-uhc-medicare',
    description:
      'An employee with Medicare retires at the end of the year and keeps UnitedHealthcare Medicare Advantage as a retiree, in a changes-only file; UnitedHealthcare gets a master policy number (REF*38) for changes.',
    tags: [...changeSubscriberRetireMeta.tags, 'master-policy'],
    profiles: { ...changeSubscriberRetireMeta.profiles, receiver: uhcMedicare },
    combinationOf: 'change-subscriber-retire',
  },
  defineChangeSubscriberRetire,
);
