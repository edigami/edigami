// An invalid envelope fixture: SE01 of a CRLF file counts two segments fewer
// than the set has. Add the object to `envelopeInvalidCases` in
// envelope-fixtures.ts to register it.
import type { EnvelopeInvalidCase } from '../envelope-fixtures.ts';
import { findSegment, setElement } from '../mutate.ts';

export const seCountTwoTooFew: EnvelopeInvalidCase = {
  id: 'se-count-two-too-few-crlf',
  description:
    'SE01 counts two segments fewer than the set has, in a CRLF file.',
  tags: ['se-count', 'one-set', 'crlf'],
  base: 'one-set-crlf',
  breaks: (segments) => {
    // Read the right count from the valid file, so it can't drift.
    const se = segments[findSegment(segments, { id: 'SE' })];
    const expected = Number(se?.elements[0]);
    const actual = expected - 2;
    return {
      mutations: [setElement({ id: 'SE' }, 1, String(actual))],
      error: {
        kind: 'se-count-mismatch',
        segment: 'SE',
        element: 'SE01',
        expected,
        actual,
      },
    };
  },
};
