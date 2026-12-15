---
'@edigami/x12-834': minor
---

`tryParse` and `parse` skip a transaction set whose ST03 isn't `005010X220A1`, and a functional group whose GS08 isn't, with one `unsupported-version` issue on that element each time. The file's other transaction sets are still read.
