import { describe, expect, it } from 'vitest';
import { parseSegment } from './segments.ts';

describe('parseSegment', () => {
  it('splits the ID from the elements', () => {
    expect(parseSegment('ST*834*0001')).toEqual({
      id: 'ST',
      elements: ['834', '0001'],
    });
  });

  it('accepts a custom separator', () => {
    expect(parseSegment('GE|1|7', '|')).toEqual({
      id: 'GE',
      elements: ['1', '7'],
    });
  });
});
