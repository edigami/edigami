// Turns segments into X12 text. Rules:
// - The four delimiters are single, distinct characters, and no letter,
//   digit or space (those appear in data).
// - A value that contains a delimiter or a line break is an error, never
//   escaped: X12 has no escaping, so a fixture with one would be corrupt.
// - Trailing empty elements, and trailing empty components of a composite,
//   are dropped, as X12 requires. ISA is fixed-width and is never trimmed.
// - The ISA must have 16 elements of exactly the widths in `isaWidths`, with
//   ISA11 and ISA16 equal to the repetition and component separators.
// Invalid fixtures are made by breaking the rendered text afterwards
// (RFC 00001), so this serializer never needs to write a broken file.
import {
  type Delimiters,
  type Element,
  isaWidths,
  type Layout,
  type Segment,
} from './segment.ts';

const newlines = { none: '', lf: '\n', crlf: '\r\n' } as const;

/** Renders segments as X12 text, following the delimiter and layout profiles. */
export function serialize(
  segments: readonly Segment[],
  delimiters: Delimiters,
  layout: Layout,
): string {
  checkDelimiters(delimiters);
  const end = delimiters.segment + newlines[layout.newline];
  const body = segments
    .map((segment) => renderSegment(segment, delimiters) + end)
    .join('');
  return layout.bom ? `﻿${body}` : body;
}

function checkDelimiters(d: Delimiters): void {
  const all = [d.element, d.component, d.repetition, d.segment];
  for (const c of all) {
    if (c.length !== 1 || /[A-Za-z0-9 \r\n]/.test(c)) {
      throw new RangeError(
        `a delimiter must be one character other than a letter, digit, space or newline, got '${c}'`,
      );
    }
  }
  if (new Set(all).size !== all.length) {
    throw new RangeError(`delimiters must differ, got '${all.join('')}'`);
  }
}

function renderSegment(segment: Segment, d: Delimiters): string {
  if (!/^[A-Z][A-Z0-9]{1,2}$/.test(segment.id)) {
    throw new RangeError(`bad segment ID '${segment.id}'`);
  }
  if (segment.id === 'ISA') {
    return renderIsa(segment, d);
  }
  const elements = trimEnd(
    segment.elements.map((element, i) =>
      renderElement(element, d, `${segment.id}${pad2(i + 1)}`),
    ),
  );
  return [segment.id, ...elements].join(d.element);
}

function renderElement(element: Element, d: Delimiters, label: string): string {
  if (typeof element === 'string') {
    checkValue(element, d, label);
    return element;
  }
  const components = element.map((component, j) => {
    checkValue(component, d, `${label}-${j + 1}`);
    return component;
  });
  return trimEnd(components).join(d.component);
}

function renderIsa(segment: Segment, d: Delimiters): string {
  if (segment.elements.length !== isaWidths.length) {
    throw new RangeError(
      `ISA must have ${isaWidths.length} elements, got ${segment.elements.length}`,
    );
  }
  const values = segment.elements.map((element, i) => {
    const label = `ISA${pad2(i + 1)}`;
    if (typeof element !== 'string') {
      throw new RangeError(`${label} can't be a composite`);
    }
    const width = isaWidths[i] as number;
    if (element.length !== width) {
      throw new RangeError(
        `${label} must be exactly ${width} characters, got '${element}'`,
      );
    }
    return element;
  });
  if (values[10] !== d.repetition) {
    throw new RangeError(
      `ISA11 must be the repetition separator '${d.repetition}', got '${values[10]}'`,
    );
  }
  if (values[15] !== d.component) {
    throw new RangeError(
      `ISA16 must be the component separator '${d.component}', got '${values[15]}'`,
    );
  }
  values.forEach((value, i) => {
    if (i !== 10 && i !== 15) {
      checkValue(value, d, `ISA${pad2(i + 1)}`);
    }
  });
  return ['ISA', ...values].join(d.element);
}

function checkValue(value: string, d: Delimiters, label: string): void {
  if (/[\r\n]/.test(value)) {
    throw new RangeError(`${label} contains a line break: '${value}'`);
  }
  for (const c of [d.element, d.component, d.repetition, d.segment]) {
    if (value.includes(c)) {
      throw new RangeError(
        `${label} contains the delimiter '${c}': '${value}'`,
      );
    }
  }
}

function trimEnd(values: string[]): string[] {
  let n = values.length;
  while (n > 0 && values[n - 1] === '') {
    n--;
  }
  return values.slice(0, n);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
