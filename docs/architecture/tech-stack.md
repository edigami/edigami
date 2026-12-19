# Tech stack

The tools and platforms chosen for the `@edigami` packages.

## Tools and platforms

| Area                         | Choice                      | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository layout            | Monorepo                    | Packages live under `packages/`, e.g. `packages/x12-core`, `packages/x12-834`                                                                                                                                                                                                                                                                                                                                                                           |
| Package scope                | `@edigami`                  | First package: `@edigami/x12-834`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Language                     | TypeScript                  |                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Package manager / workspaces | pnpm workspaces             |                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Module format (npm)          | ESM only                    | No CommonJS build; works on Node.js 20+, Deno, Bun and browsers                                                                                                                                                                                                                                                                                                                                                                                         |
| Build tool                   | tsdown                      | Builds the npm output; JSR publishes the TypeScript source directly                                                                                                                                                                                                                                                                                                                                                                                     |
| Linting and formatting       | Biome (2-space indentation) |                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Test framework               | Vitest                      |                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| CI                           | GitHub Actions              |                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Versioning and releases      | Changesets                  | Every published package is in one fixed group (`fixed` in `.changeset/config.json`), so they always share a version: a release publishes all of them, even one with no change, and a caller never has to work out which versions go together. Revisit at 1.0, where one package's breaking change would force a major version on all of them. Changesets only updates `package.json`, so the version in `jsr.json` needs a sync step before JSR publish |
| Registries                   | npm and JSR                 | Every library is published to both; an app only to npm (see [Apps](#apps))                                                                                                                                                                                                                                                                                                                                                                              |
| Source hosting               | GitHub                      | Org `edigami`                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## Repository layout

- `packages/x12-core` — shared X12 building blocks
- `packages/x12-834` — the 834 transaction set; depends on `x12-core`
- `pnpm-workspace.yaml` — the pnpm workspace. Root `package.json` also lists `workspaces`, because the JSR publisher only reads that field to resolve `@edigami/x12-core`
- `tsconfig.base.json` — shared compiler options; each package extends it
- `.changeset/` — Changesets config and pending changesets
- `scripts/sync-jsr-versions.mjs` — copies each package's version into its `jsr.json`; runs as part of `pnpm version-packages`

### How a package is wired

- In the repo, `exports` in `package.json` points at `src/index.ts`, so packages and tests use each other's source without building first.
- When published to npm, `publishConfig.exports` replaces it with the built `dist/` files.
- `publishConfig` also adds top-level `types` and `main` for the same files, because TypeScript's older `moduleResolution: "node"` ignores `exports`. A test checks every published package has them.
- JSR publishes the TypeScript source in `src/` as described by `jsr.json`, without test files.
- Relative imports use the `.ts` extension, which Deno and JSR require.
- `tsconfig.base.json` includes only the `ES2022` library, with no DOM or Node.js types. A package that relies on runtime-specific APIs fails type-checking, which keeps packages portable across the target environments.
- `isolatedDeclarations` requires explicit types on exports. That's what JSR needs to avoid "slow types", and it lets tsdown generate `.d.ts` files quickly.

## Releases

`.github/workflows/release.yml` runs on every push to `main`:

- With pending changesets, it opens or updates a "chore: version packages" pull request made by `pnpm version-packages`.
- With none, for example right after that pull request is merged, it runs `pnpm release` to publish every version not yet on npm, then `jsr publish` in `packages/x12-core` and `packages/x12-834`, in that order. JSR skips versions it already has.

Both registries use trusted publishing (GitHub OIDC), so the repo holds no registry tokens and both add provenance:

- **npm:** each package has a trusted publisher for `edigami/edigami` and `release.yml`, with only "Allow npm publish" checked. It needs npm 11.5.1+, so the workflow upgrades npm; pnpm 9 hands the upload to it. npm rejects the publish unless `repository.url` in `package.json` matches the repo.
- **JSR:** each package is linked to `edigami/edigami` on jsr.io.
- The `edigami` GitHub org and the repo both allow GitHub Actions to create pull requests; the org setting must be on before the repo setting can be.

Both registries trust the repo itself, not only its name. If the repo is recreated or moved, even under the same name, publishing fails until each package trusts it again: npm stops with `ENEEDAUTH`, and JSR with `actorNotScopeMember`. To fix it:

1. On npmjs.com, for each package: Settings → Trusted publishing, remove the GitHub Actions publisher and add it again (owner `edigami`, repository `edigami`, workflow `release.yml`, no environment).
2. On jsr.io, for each package: Settings, remove the link to the GitHub repository and link `edigami/edigami` again.
3. Run the Release workflow again (Actions → Release → Run workflow, or `gh workflow run release.yml`). It publishes only what is missing: versions already on npm and JSR, and tags already pushed, are skipped.

A run started within minutes of a publish can fail with `409 Conflict … Cannot publish over previously staged version`, because npm doesn't list the new version yet, so the run tries to publish it again. Nothing is changed. Run the workflow again a few minutes later.

### Publishing by hand

Only if CI can't. Never run `npm publish` in a package folder: npm ignores `publishConfig.exports` and doesn't rewrite `workspace:^`, so the result is broken. npm requires 2FA, and with a passkey, `--otp` codes don't exist, so pack with pnpm and upload with npm:

```sh
pnpm build
cd packages/x12-core && pnpm pack && npm publish edigami-x12-core-<version>.tgz
```

`npm publish` prints a link to approve the publish with the passkey. Run Changesets commands from PowerShell or Windows Terminal rather than Git Bash, where Node often can't prompt interactively.

## Target execution environments

Every published library must run on all of these. An app is the exception (see [Apps](#apps)).

- Node.js
- Deno
- Bun
- Web browsers


## Apps

An app is a package people run as a command rather than import: it has a `bin`, and it may use a terminal or a browser. The first is `@edigami/x12-viewer` ([RFC 00005](../rfc/00005-x12-viewer.md)). An app can't meet the libraries' rules above, so it follows these instead.

- **Runtime:** Node.js only, the version in the root `engines`. Deno and Bun are a later step, so the rules below keep them close.
- **Registry:** npm only, with no `jsr.json`. `scripts/sync-jsr-versions.mjs` already skips a package without one, and the JSR step of `release.yml` lists the packages it publishes.
- **Versioning:** in the `fixed` group with every other package, so it shares their version.
- **Hard rules,** checked by a convention test, because each is expensive to undo:
  1. No native addons and no install scripts, in the app or in its dependencies. Bun skips untrusted install scripts, Deno runs them only with `--allow-scripts`, and Deno supports native addons poorly.
  2. Only `node:`-prefixed built-ins, as few as possible.
  3. Every input and output goes through one adapter module (files, the terminal, the local server, opening a browser), so another runtime needs one new adapter, not changes throughout.
- **Softer rules:** prefer web-standard APIs where every runtime has them (`TextDecoder`, web streams, `URL`), and fall back to plain output instead of failing when there's no terminal.
- **The portable logic goes in a library,** which keeps the libraries' rules. The app only reads input, draws, and writes output. For the viewer, the library is `@edigami/x12-view-model`.
- **Deno and Bun in CI:** an informational job runs the app under both. It may fail without failing the build, and promises nothing.

## Future additions

- **Nx** — the next tool to add once the monorepo needs better management: task caching, affected-only CI runs and a dependency graph. Not adopted yet because pnpm workspaces already build packages in dependency order, which is enough for a handful of small packages. `nx init` can add it on top of the existing pnpm workspace later without moving files. Use Changesets for releases, not `nx release`, so only one tool versions the packages.
