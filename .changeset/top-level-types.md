---
"@edigami/x12-core": patch
"@edigami/x12-834": patch
---

Find the types under TypeScript's older `moduleResolution: "node"`. That setting ignores `exports`, so it found no types and reported "Cannot find module". The package.json now also names `types` and `main` at its top level.
