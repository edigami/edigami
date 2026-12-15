import { type Delimiters, readIsa } from './isa.ts';
import type { X12Issue } from './issues.ts';
import { parseSegment, type Segment } from './segments.ts';

/** A segment, with where it starts in the text and its number in the file. */
export interface PositionedSegment extends Segment {
  /** Where the segment starts, in UTF-16 code units from the start of the text. */
  readonly offset: number;
  /** The segment's number in the file, from 1 (ISA). */
  readonly segmentNumber: number;
}

/**
 * What {@link readSegments} yields, in this order:
 *
 * - `delimiters`, once, as soon as ISA is read;
 * - `issue`, for each issue ISA has. After one that stops reading, such as
 *   `bom`, nothing else follows;
 * - `segment`, for each segment, ISA included;
 * - `unterminated`, last, when the text ends inside a segment: the text after
 *   the last terminator, or all of it when ISA itself is cut short.
 */
export type ReaderItem =
  | { readonly type: 'delimiters'; readonly delimiters: Delimiters }
  | { readonly type: 'issue'; readonly issue: X12Issue }
  | ({ readonly type: 'segment' } & PositionedSegment)
  | {
      readonly type: 'unterminated';
      readonly text: string;
      readonly offset: number;
      readonly segmentNumber: number;
    };

/**
 * Reads X12 text, given in chunks of any size, into its segments (RFC 00003,
 * decisions 3 and 7). Chunks may split the text anywhere, even inside ISA or
 * between the CR and LF of a CRLF: the result is the same as for the whole
 * text in one chunk.
 *
 * The delimiters come from ISA. One line break (CR, LF or CRLF) right after a
 * terminator is layout and is skipped; nothing else is trimmed, so a space or
 * a tab inside an element is data, and so is a second line break.
 */
export function* readSegments(
  chunks: Iterable<string>,
): Generator<ReaderItem, void, undefined> {
  let buffer = '';
  /** The offset in the whole text of `buffer[0]`. */
  let base = 0;
  let delimiters: Delimiters | undefined;
  let segmentNumber = 0;
  /** Whether a line break may still be skipped at the start of `buffer`. */
  let afterTerminator = false;

  /** Yields every segment `buffer` holds in full, and drops their text. */
  function* drain(final: boolean): Generator<ReaderItem, boolean, undefined> {
    if (delimiters === undefined) {
      const reading = readIsa(buffer);
      if (reading.status === 'incomplete') return true;
      if (reading.status === 'stopped') {
        for (const issue of reading.issues) yield { type: 'issue', issue };
        return false;
      }
      delimiters = reading.delimiters;
      yield { type: 'delimiters', delimiters };
      for (const issue of reading.issues) yield { type: 'issue', issue };
      yield {
        type: 'segment',
        ...reading.segment,
        offset: 0,
        segmentNumber: 1,
      };
      segmentNumber = 1;
      consume(reading.end);
      afterTerminator = true;
    }
    const { element, segment: terminator } = delimiters;
    for (;;) {
      if (afterTerminator) {
        const skip = lineBreakAt(buffer, final);
        if (skip === undefined) return true;
        consume(skip);
        afterTerminator = false;
      }
      const end = buffer.indexOf(terminator);
      if (end === -1) return true;
      segmentNumber += 1;
      yield {
        type: 'segment',
        ...parseSegment(buffer.slice(0, end), element),
        offset: base,
        segmentNumber,
      };
      consume(end + 1);
      afterTerminator = true;
    }
  }

  function consume(length: number) {
    buffer = buffer.slice(length);
    base += length;
  }

  for (const chunk of chunks) {
    buffer += chunk;
    if (!(yield* drain(false))) return;
  }
  if (!(yield* drain(true))) return;
  if (buffer.length > 0) {
    yield {
      type: 'unterminated',
      text: buffer,
      offset: base,
      segmentNumber: segmentNumber + 1,
    };
  }
}

/**
 * How many characters of line break start `text`: 2 for CRLF, 1 for a CR or
 * an LF alone, 0 for anything else. `undefined` when that can't be told yet:
 * the text is empty, or is a lone CR that an LF in the next chunk may follow.
 */
function lineBreakAt(text: string, final: boolean): number | undefined {
  const [first, second] = text;
  if (first === undefined) return final ? 0 : undefined;
  if (first === '\n') return 1;
  if (first !== '\r') return 0;
  if (second === undefined) return final ? 1 : undefined;
  return second === '\n' ? 2 : 1;
}
