import { type Enrollment834File, parse, X12Error } from '@edigami/x12-834';

/**
 * Reads an 834 file that must have no issue at all. Returns its model, or
 * `undefined` after passing each issue's message to `report`.
 */
export function readStrictly(
  text: string,
  report: (message: string) => void,
): Enrollment834File | undefined {
  try {
    return parse(text).value;
  } catch (error) {
    // parse throws an X12Error holding every issue tryParse would return.
    // Anything else is a bug, not bad data, so let it through.
    if (!(error instanceof X12Error)) throw error;
    for (const issue of error.issues) report(issue.message);
    return undefined;
  }
}
