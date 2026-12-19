---
'@edigami/x12-834': minor
---

Map more of the data that was kept only in the loop tree into the model:

- Add `contact` to `Member`: loop 2100A's PER, each type and number pair (PER03–PER08) in file order, for example `TE` telephone or `EM` email. It is left out when the member sends no PER. The new type `Communication` is exported.
