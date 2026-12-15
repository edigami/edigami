---
"@edigami/x12-834": minor
---

Read loop 2200 and INS10 of each member:

- `member.disabled` (INS10): `true` for `Y`, `false` for any other value sent, left out when INS10 is empty.
- `member.disabilities` (2200): one `Disability` per DSB, with its `type` (DSB01) and its `start` and `end` (DTP*360 and DTP*361). Left out when the member has none.
- The `Disability` type is exported.
