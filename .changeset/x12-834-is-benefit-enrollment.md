---
'@edigami/x12-834': minor
---

`isBenefitEnrollment` now reads a whole interchange with the delimiters its ISA declares, and is true when its first `ST` is an 834; before, it returned false for any text that starts with `ISA`. A bare transaction set starting with `ST` is still read with the default delimiters `~` and `*`. An interchange whose ISA can't be read (a byte-order mark, or a version other than `00501`) is not recognized.
