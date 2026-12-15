---
"@edigami/x12-core": minor
---

Add the transaction set spec types and the loop matcher (RFC 00003, decision 4):

- `TransactionSetSpec`, `LoopSpec`, `SegmentUse`, `ElementSpec`, `ElementType` and `Qualifier`: generic types for the structure an implementation guide defines, written in advance by each transaction set's package. A loop lists its segments and child loops in the guide's order, opener first; a qualifier tells apart uses of the same segment, such as `NM1*IL` and `NM1*70`. Each entry may carry a `source`, the guide row or map it comes from.
- `LoopMatcher` and `matchLoops`: place a transaction set's segments in the loops of its spec, one segment at a time and with no lookahead, into a tree of `Loop` and segments. A segment the spec doesn't allow where it sits, or one past its `max`, is an `unknown-segment` issue listing the segments `allowed` there; it is kept in the tree, and matching goes on in the same loop.
