// The scenario registry: every scenario `pnpm fixtures` writes, in order.
// Add a new scenario here.
import type { Scenario } from '../scenario.ts';
import { addDependentToSubscriber } from './add-dependent-to-subscriber.ts';
import { addSubscriberAlone } from './add-subscriber-alone.ts';
import { addSubscriberAloneDeltaCare } from './add-subscriber-alone-delta-care.ts';
import { addSubscriberAloneUdp } from './add-subscriber-alone-udp.ts';
import { addSubscriberSignatureDate } from './add-subscriber-signature-date.ts';
import { addSubscriberWithDependents } from './add-subscriber-with-dependents.ts';
import { addSubscriberWithPartnerAndFosterChild } from './add-subscriber-with-partner-and-foster-child.ts';
import { allAtOnce } from './all-at-once.ts';
import { allAtOnceDental } from './all-at-once-dental.ts';
import { apexAddSubscriber } from './apex-add-subscriber.ts';
import { bciAddSubscriber } from './bci-add-subscriber.ts';
import { cancelSubscriber } from './cancel-subscriber.ts';
import { changeDependentDisability } from './change-dependent-disability.ts';
import { changeSubscriberCobra } from './change-subscriber-cobra.ts';
import { changeSubscriberMailingAddress } from './change-subscriber-mailing-address.ts';
import { changeSubscriberName } from './change-subscriber-name.ts';
import { changeSubscriberPlan } from './change-subscriber-plan.ts';
import { changeSubscriberRetire } from './change-subscriber-retire.ts';
import { changeSubscriberRetirePartD } from './change-subscriber-retire-part-d.ts';
import { changeSubscriberRetireUhcMedicare } from './change-subscriber-retire-uhc-medicare.ts';
import { ihcpAddSubscriber } from './ihcp-add-subscriber.ts';
import { monthlyAudit } from './monthly-audit.ts';
import { terminateDependent } from './terminate-dependent.ts';
import { terminateSpouseDeath } from './terminate-spouse-death.ts';
import { terminateSpouseDivorce } from './terminate-spouse-divorce.ts';
import { terminateSubscriber } from './terminate-subscriber.ts';
import { wahbeAddSubscriber } from './wahbe-add-subscriber.ts';
import { wahbeReinstateSubscriber } from './wahbe-reinstate-subscriber.ts';

/** Every registered scenario. */
export const scenarios: readonly Scenario[] = [
  addSubscriberAlone,
  addSubscriberWithDependents,
  changeSubscriberName,
  addDependentToSubscriber,
  terminateSubscriber,
  terminateDependent,
  cancelSubscriber,
  monthlyAudit,
  addSubscriberAloneDeltaCare,
  addSubscriberAloneUdp,
  changeSubscriberPlan,
  changeSubscriberMailingAddress,
  addSubscriberWithPartnerAndFosterChild,
  terminateSpouseDivorce,
  terminateSpouseDeath,
  changeDependentDisability,
  changeSubscriberCobra,
  addSubscriberSignatureDate,
  changeSubscriberRetire,
  changeSubscriberRetireUhcMedicare,
  changeSubscriberRetirePartD,
  allAtOnce,
  allAtOnceDental,
  wahbeAddSubscriber,
  wahbeReinstateSubscriber,
  ihcpAddSubscriber,
  bciAddSubscriber,
  apexAddSubscriber,
];
