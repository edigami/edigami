import {
  insuranceLineCodes,
  maintenanceTypeCodes,
  tryParse,
} from '@edigami/x12-834';

/**
 * Describes an 834 file in plain words: one line per member, then one line
 * per issue. `text` is the whole file, read as a string.
 */
export function describe834(text: string): string[] {
  // tryParse never throws for bad data: it reads what it can, and lists
  // every issue it finds, in the order of the text.
  const { value, issues } = tryParse(text);
  const lines: string[] = [];
  for (const set of value.transactionSets) {
    for (const member of set.members) {
      const { first, last } = member.name;
      const who = member.subscriber ? 'subscriber' : 'dependent';
      // Codes stay as sent, such as `021`; the code tables name them.
      const change =
        maintenanceTypeCodes[member.maintenanceType] ?? member.maintenanceType;
      const coverages = member.coverages.map((coverage) => {
        const line =
          insuranceLineCodes[coverage.insuranceLine] ?? coverage.insuranceLine;
        // A D8 date is an ISO string; an RD8 period is `{ start, end }`.
        const start =
          typeof coverage.start === 'object'
            ? coverage.start.start
            : coverage.start;
        return start === undefined ? line : `${line} from ${start}`;
      });
      lines.push(
        `${first ?? ''} ${last}, ${who}: ${change}; ${coverages.join(', ')}`,
      );
    }
  }
  for (const issue of issues) {
    lines.push(
      `${issue.kind} at ${issue.element ?? issue.segment}, segment ${issue.segmentNumber}: ${issue.actual}`,
    );
  }
  return lines;
}
