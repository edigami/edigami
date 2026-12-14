# Fixtures

Test input files shared by every package. [RFC 00001](../docs/rfc/00001-fixtures-as-test-data-source.md) explains the layout and why the files are here.

## Provenance rules

- **Every file is synthetic, written for edigami.** Never add an X12 file from an outside source, in whole or in part, verbatim or lightly edited: not the TR3 implementation guide examples, not companion guide samples, not files from other open-source projects. Their licenses don't allow it. Read them for reference only and keep copies outside the repo.
- **Start from a scenario, not a file.** Each fixture begins as a one-line description, such as "add a subscriber alone", never as a copy of a reference file.
- **Fake values in realistic shapes** ([RFC 00002](../docs/rfc/00002-x12-834-faker.md), decision 14):
  - every person's name contains a `TEST` marker
  - SSNs only from area `900`–`999` with group `01`–`49`, in generated and hand-written files alike
  - phone numbers 555-0100 to 555-0199, emails at `example.com`
  - sender, receiver, carrier and group IDs start with `EDIGAMI` or `TEST`, never a real trading partner's ID or tax ID
  - real public reference data (WA cities, ZIP and county codes) is fine; street addresses stay fake
  - dates are fixed by each scenario's `asOf`, never today's date
- **Every file is listed** in the `SOURCES.md` of its folder, with its scenario and where it came from. A file that isn't listed doesn't belong here. `pnpm fixtures` writes each `SOURCES.md`, and a faker test fails if any file here other than this README isn't one that `pnpm fixtures` writes or a hand-written cross-check file.

## Generated files

Most files are written by `@edigami/x12-834-faker` (`packages/x12-834-faker/`). Each valid `.x12` file has a `.truth.json` sidecar next to it: the model the faker built, with the scenario id, seed and profiles. Its shape is the faker's `Truth834` type, versioned by `schemaVersion`. In `x12/envelope/` the sidecar is an `EnvelopeTruth` instead: the file's delimiters, layout and every control number and count. Each `.x12` file in an `invalid/` folder has a `.error.json` sidecar instead: the error a parser should report, with its kind, segment, element and the expected and actual values (the faker's `ExpectedError` type). Each invalid file is a valid one with one value broken after rendering. Don't edit them by hand: change the scenario, then run

```sh
pnpm fixtures
```

and commit the result. CI regenerates them and fails if `fixtures/` changes.

`pnpm fixtures` and `pnpm fixtures:seeds` run the faker's TypeScript source directly, so they need Node.js 22.18 or later, which strips the types without a flag. The published `@edigami` packages still run on Node.js 20+ ([tech stack](../docs/architecture/tech-stack.md)).

## Hand-written files

The `cross-check-*.x12` files in `x12/834/005010X220A1/valid/` were written by hand from the HCA companion guide, without the faker ([RFC 00002](../docs/rfc/00002-x12-834-faker.md), decision 10C). They catch mistakes in the faker itself. For each one, `packages/x12-834-faker/src/cross-checks/` builds the same case with every field pinned, and a test fails unless the faker writes the same bytes. `pnpm fixtures` writes their `.truth.json` sidecars and `SOURCES.md` rows, never the `.x12` files.

When the test fails, read both against the guide and fix whichever is wrong. If the file is wrong, change it by hand along with its scenario. Never copy the faker's output into it.

## Validation

Every file is checked by pyx12: files under `valid/` must pass, files under `invalid/` must fail for the reason their `.error.json` records. Run `pnpm fixtures:check`; [scripts/fixtures-check](../scripts/fixtures-check/README.md) explains the setup. CI runs it too.

## Line endings

`.x12` files are marked `-text` in `.gitattributes`, so Git stores their bytes unchanged. Some fixtures deliberately use CRLF, no newlines or a byte-order mark; check that your editor doesn't "fix" them.
