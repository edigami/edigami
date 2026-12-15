---
'@edigami/x12-core': minor
---

Skip the loops a spec recognizes but doesn't read (RFC 00003, decision 6):

- A `LoopSpec` with the new `unsupported: true` needs to hold only its opener.
- When such a loop opens, `LoopMatcher` and `matchLoops` report one `unsupported-loop` issue that names the loop. They keep every segment after the opener in that loop, with no check and no issue, until a segment opens a loop at the same level or higher.
