---
"@edigami/x12-834": minor
---

Read loops 2100B and 2100C of each member:

- `member.incorrect` (2100B, NM1*70): what the member was known as before a correction, with its `name`, and its `ssn` and `demographics` when they changed. 2100A's NM101 is then `74`.
- `member.mailingAddress` (2100C, NM1*31, N3 and N4): where mail goes, when it isn't the residence `address`.
- The `IncorrectMember` type is exported.
