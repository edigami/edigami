---
'@edigami/x12-core': minor
---

Check elements against the spec (RFC 00003, decisions 4 and 5):

- `checkElements` checks a segment's elements against those its `SegmentUse` lists. An `ID` element with a code list must hold one of its codes, or it is an `invalid-code` issue listing the codes `allowed`. A date must be a real calendar date, or it is an `invalid-date` issue. A date is a `DT` element, or one whose new `ElementSpec.formatQualifier` element says `D8` or `RD8`. The issue's `offset` is where the element starts. An empty element isn't checked.
- `LoopMatcher` and `matchLoops` run these checks on every segment they place, its loop's opener included, and keep a bad value as sent. `LoopMatcher.push` now returns a list of issues.
- `toIsoDate` turns a `CCYYMMDD` date into an ISO string, or gives `undefined` when it isn't a real calendar date.
