---
"@edigami/x12-core": minor
---

**Breaking:** the envelopes take X12's names (RFC 00003, decision 10), so the API says what the X12 standard, the glossary and the issue kinds say. Each envelope's `name` and its exported constant change:

| Before                                     | After                                                              |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `exchange` / `exchangeSpec`                | `interchange` / `interchangeEnvelope`                              |
| `batch` / `batchSpec`                      | `functional-group` / `functionalGroupEnvelope`                     |
| `document` / `documentSpec`                | `transaction-set` / `transactionSetEnvelope`                       |
| `exchange-receipt` / `exchangeReceiptSpec` | `interchange-acknowledgment` / `interchangeAcknowledgmentEnvelope` |

The `EnvelopeSpec` type and `standardEnvelopeSpecs` keep their names. `parseEnvelopes`'s messages use the new names, for example "GS must sit inside interchange". The old names aren't kept as aliases.

**Breaking:** `splitSegments` is removed. It took the terminator as an argument instead of reading it from ISA, and trimmed all whitespace around each segment, which drops spaces and tabs that are data. Use `readSegments` instead. `parseSegment` stays.
