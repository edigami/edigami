---
'@edigami/x12-core': minor
---

Check envelope counts and control numbers in `parseEnvelopes` (RFC 00003, decision 5):

- `EnvelopeSpec` has two new optional fields. `count` names the closer's element that counts what the envelope holds: its segments, or the envelopes of one name directly inside it. `controlNumber` names the opener's element that the closer repeats. The standard specs set both: SE01, GE01 and IEA01, and ST02/SE02, GS06/GE02 and ISA13/IEA02.
- A wrong count gives `se-count-mismatch`, `ge-count-mismatch` or `iea-count-mismatch`. `expected` is the real count, and `actual` is what the closer has, as a number when it is one. A control number the closer doesn't repeat gives one of the 3 `…-control-number-mismatch` kinds, with both values as strings. Envelopes closed by a closer out of order aren't checked, because that closer has already been reported.
- The new third parameter, `textLength`, is the text's length. A `truncated` issue reports it as `actual` and `offset`. Without it, both default to where the last segment ends, which doesn't count a line break after it.
