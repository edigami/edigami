---
"@edigami/x12-core": minor
---

Add `readIsa`, which reads the delimiters from an interchange's ISA (RFC 00003, decision 3):

- The element separator is the character after `ISA`. The 16 elements are found by counting separators, not by fixed positions. ISA11 gives the repetition separator, ISA16 the component separator, and the character after ISA16 the segment terminator, returned as `Delimiters`.
- An ISA that isn't 106 characters long, such as one with ISA06 unpadded, is still read, with an `invalid-isa-length` issue.
- It stops with one issue at a byte-order mark (`bom`), at delimiters that are letters, digits, spaces, repeated or found in ISA's data (`invalid-delimiters`), and at an ISA12 other than `00501` (`unsupported-version`).
- It returns `incomplete` when the text ends before the ISA does.
