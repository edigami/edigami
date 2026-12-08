import { describe, expect, it } from "vitest";
import {
  batchSpec,
  documentSpec,
  type EnvelopeSpec,
  exchangeReceiptSpec,
  exchangeSpec,
  parseEnvelopes,
} from "./envelopes.ts";
import { parseSegment, splitSegments } from "./segments.ts";

const segmentsOf = (text: string) =>
  splitSegments(text).map((s) => parseSegment(s));

describe("parseEnvelopes", () => {
  it("nests documents inside batches inside an exchange", () => {
    const [exchange, ...rest] = parseEnvelopes(
      segmentsOf(
        "ISA*00~GS*BE*1~ST*834*0001~BGN*00~SE*3*0001~ST*834*0002~SE*2*0002~GE*2*1~IEA*1~",
      ),
    );

    expect(rest).toEqual([]);
    expect(exchange?.spec).toBe(exchangeSpec);
    expect(exchange?.closer?.id).toBe("IEA");

    const [batch] = exchange?.content ?? [];
    expect(batch).toMatchObject({ spec: batchSpec, closer: { id: "GE" } });

    const documents = batch && "content" in batch ? batch.content : [];
    expect(documents).toHaveLength(2);
    expect(documents[0]).toMatchObject({
      spec: documentSpec,
      opener: { id: "ST", elements: ["834", "0001"] },
      content: [{ id: "BGN", elements: ["00"] }],
      closer: { id: "SE" },
    });
  });

  it("accepts an exchange receipt standing alone in an exchange", () => {
    const [exchange] = parseEnvelopes(
      segmentsOf("ISA*00~TA1*000000001*A~IEA*0~"),
    );

    expect(exchange?.content).toEqual([
      {
        spec: exchangeReceiptSpec,
        opener: { id: "TA1", elements: ["000000001", "A"] },
        content: [],
      },
    ]);
  });

  it.each([
    [
      "a batch outside an exchange",
      "GS*BE~GE*0~",
      /GS must sit inside exchange/,
    ],
    [
      "a document directly in an exchange",
      "ISA~ST*834~SE*1~IEA~",
      /ST must sit inside batch/,
    ],
    [
      "an exchange receipt in a batch",
      "ISA~GS~TA1~GE~IEA~",
      /TA1 must sit inside exchange/,
    ],
    ["a closer out of order", "ISA~GS~ST~GE~IEA~", /GE doesn't close document/],
    ["a missing closer", "ISA~GS~GE~", /exchange is missing IEA/],
    ["a stray segment", "BGN*00~", /BGN sits outside every envelope/],
  ])("rejects %s", (_, text, message) => {
    expect(() => parseEnvelopes(segmentsOf(text))).toThrow(message);
  });

  it("accepts custom envelope specs", () => {
    const loop: EnvelopeSpec = { name: "loop", opener: "LS", closer: "LE" };
    const [envelope] = parseEnvelopes(segmentsOf("LS~N1~LE~"), [loop]);

    expect(envelope).toMatchObject({ spec: loop, content: [{ id: "N1" }] });
  });
});
