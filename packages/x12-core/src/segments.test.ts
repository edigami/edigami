import { describe, expect, it } from 'vitest';
import { parseSegment, splitSegments } from './segments.ts';

describe('splitSegments', () => {
  it('splits on the terminator and drops empty segments', () => {
    expect(splitSegments('ST*834*0001~\nBGN*00*12345~\n')).toEqual([
      'ST*834*0001',
      'BGN*00*12345',
    ]);
  });

  it('accepts a custom terminator', () => {
    expect(splitSegments("ST*834'SE*2'", "'")).toEqual(['ST*834', 'SE*2']);
  });
});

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
