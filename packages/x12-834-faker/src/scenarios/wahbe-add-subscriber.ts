// WAHBE's first scenario (cross-validation plan, step 1c): one person enrolls
// in a health plan through the Exchange, in a changes-only file (BGN08 = 2).
// The subscriber gives a primary phone, an alternate phone and an email,
// which WAHBE sends in PER (WAHBE-2025 pp.33–34), and says they don't use
// tobacco, which WAHBE sends in HLH (WAHBE-2025 p.34). They write English
// and speak Spanish, which WAHBE sends in two LUI, one per use (WAHBE-2025
// pp.34–35). They enrolled through a broker, so the file names the broker
// agency and the broker person, each in a loop 1000C (WAHBE-2025 pp.30–31).
//
// WAHBE's codes:
// - INS03 `021` (add) with INS04 `EC`, member benefit selection
//   (WAHBE-2025 p.21).
// - HD05 `FAM`: in the individual market everyone in the household is
//   covered, so a subscriber alone is `FAM` too (WAHBE-2025 p.22).
//
// Every value is synthetic: placeholder IDs from the profiles and for the
// brokers, TEST-marked names, an SSN from the 900-999 area, a fake street, phone numbers from
// 555-0100 to 555-0199 and an example.com email (identity.ts).
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { wahbe } from '../profiles/wahbe.ts';
import { wahbeHealth } from '../profiles/wahbe-health.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 17);
const ssn = '900010022';

/** A subscriber with phones, email, tobacco use, languages and brokers, sent by `wahbe` to `wahbeHealth`. */
export const wahbeAddSubscriber: Scenario = scenario(
  {
    id: 'wahbe-add-subscriber',
    description:
      'One person enrolls in a health plan through the Exchange, with phone numbers and an email (PER), no tobacco use (HLH) and languages (LUI), through a broker agency and broker person (loop 1000C), in a changes-only file.',
    tags: [
      'addition',
      'subscriber',
      'contact',
      'health',
      'language',
      'broker',
      'changes-only',
    ],
    profiles: { sender: wahbe, receiver: wahbeHealth },
  },
  (b) =>
    b
      .file({ asOf, time: '1000', reference: 'EDIGAMI-0022', action: '2' })
      // The agency by its federal tax ID, the person by their state license
      // number.
      .addBroker({
        name: 'EDIGAMI TEST BROKERAGE',
        idQualifier: 'FI',
        id: 'EDIGAMI-BROKER-AGENCY',
      })
      .addBroker({
        name: 'TESTMAPLE TESTBROKER',
        idQualifier: '94',
        id: 'EDIGAMI-BROKER-LICENSE',
      })
      // Addition (021), member benefit selection (EC), active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: 'EC',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTWILLOW', first: 'TESTRIVER' },
          ssn,
          contact: [
            { type: 'TE', number: '3605550142' },
            { type: 'AP', number: '2065550187' },
            { type: 'EM', number: 'testriver.testwillow@example.com' },
          ],
          address: {
            lines: ['220 TESTCEDAR AVE'],
            city: 'OLYMPIA',
            state: 'WA',
            zip: '98501',
          },
          demographics: { birthDate: parseCcyymmdd('19910304'), gender: 'M' },
          health: { code: 'N' },
          languages: [
            { code: 'eng', use: '6' },
            { code: 'spa', use: '7' },
          ],
        },
        // The household is the subscriber alone, from the first of next
        // month, in the receiver's only plan.
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'FAM',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
