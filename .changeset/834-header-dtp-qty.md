---
"@edigami/x12-834": patch
---

Accept the header's DTP, the file effective date, and QTY, the control totals, after REF*38. Both are situational in the 005010X220A1 guide, but the spec left them out, so a valid file that sent them got an `unknown-segment` error: "DTP isn't allowed at the top of the transaction set here; allowed: N1, INS". The header DTP's date is now checked like any other.
