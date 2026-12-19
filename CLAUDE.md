# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Docs

- [Architecture](docs/architecture/README.md) — start here for the tech stack and other architecture decisions
- [Style](docs/STYLE.md) — conventions to follow, including commit message format
- [RFCs](docs/rfc/README.md) — how RFCs are written, and what their statuses (DRAFT, ACCEPTED, DONE…) mean
- [Ask subject-matter experts](docs/ASK-SUBJECT-MATTER-EXPERTS.md) — open questions about what an 834 means in business terms; add one here whenever a scenario or rule has to guess

## Test data: never commit third-party X12 files

**Never commit X12/EDI files from outside sources to this repo**, in whole or in part, verbatim or lightly edited. This covers:

- Healthcare-Data-Insight `api-examples`
- EdiFabric `edifabric-examples-x12`
- Databricks `x12-edi-parser`
- the examples in the X12 TR3 implementation guides
- any other source marked "Reference only" in [RFC 00001](docs/rfc/00001-fixtures-as-test-data-source.md)

Their licenses don't allow it. Read them for reference only, and keep any downloaded copies outside the repo. Every fixture we commit is a synthetic file written for this project.

## Commands

Run from the repo root:

- `pnpm install` — install dependencies and link workspace packages
- `pnpm lint` / `pnpm format` — check / fix lint and formatting (Biome)
- `pnpm typecheck` — type-check every package
- `pnpm build` — build every package's npm output into `dist/` (tsdown)
- `pnpm test` — run all tests (Vitest)
- `pnpm changeset` — record a change for the next release
