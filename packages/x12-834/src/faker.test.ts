// The faker is a devDependency of this package (RFC 00003, decision 9): tests
// build their 834 files from its scenarios. This smoke test shows the link
// works before any parser test relies on it.
import {
  defaultDelimiters,
  linePerSegment,
  render834,
  scenarios,
  serialize,
} from '@edigami/x12-834-faker';
import { describe, expect, it } from 'vitest';

describe('@edigami/x12-834-faker as a devDependency', () => {
  it('builds a scenario into an 834 file', () => {
    const scenario = scenarios.find((s) => s.id === 'add-subscriber-alone');
    if (scenario === undefined) {
      throw new Error("the faker has no 'add-subscriber-alone' scenario");
    }
    const x12 = serialize(
      render834(scenario.build()),
      defaultDelimiters,
      linePerSegment,
    );
    expect(x12).toMatch(/^ISA\*/);
    expect(x12).toContain('ST*834*');
    expect(x12.trimEnd()).toMatch(/IEA\*1\*\d{9}~$/);
  });
});
