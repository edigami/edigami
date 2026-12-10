import {
  defaultDelimiters,
  deltaCare,
  firstOfNextMonth,
  hcaPebb,
  linePerSegment,
  plainDate,
  render834,
  serialize,
  Transaction834Builder,
} from '@edigami/x12-834-faker';

// The file's date. Every date in the file comes from it, never the clock.
const asOf = plainDate(2027, 3, 15);

// HCA (sender) enrolls one employee with DeltaCare (receiver). The seed picks
// what the scenario leaves out: the name, SSN, address and birth date.
const model = new Transaction834Builder(
  { sender: hcaPebb, receiver: deltaCare },
  { seed: 7 },
)
  .file({ asOf, time: '1200', reference: 'EDIGAMI-EXAMPLE', action: '2' })
  .addSubscriber(
    // INS03 `021` addition, INS04 `28` initial enrollment, INS05 `A` active.
    { maintenanceType: '021', maintenanceReason: '28', benefitStatus: 'A' },
    // Employee-only dental coverage from the first of next month. The plan
    // comes from the receiver profile.
    (m) =>
      m.addCoverage({
        maintenanceType: '021',
        coverageLevel: 'EMP',
        start: firstOfNextMonth(asOf),
      }),
  )
  .build();

/** The 834 file as text: one segment per line. */
export const x12: string = serialize(
  render834(model),
  defaultDelimiters,
  linePerSegment,
);
