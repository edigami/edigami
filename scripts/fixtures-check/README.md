# fixtures-check

Validates every X12 fixture with [pyx12](https://github.com/azoner/pyx12), all in one Python process. Every file under a `valid/` folder must pass, and every file under an `invalid/` folder must fail for the reason its `.error.json` sidecar records. CI runs it in the `fixtures` job.

pyx12 is a tool we run. None of its files are committed. It isn't the official X12 validator, so if it disagrees with the faker, look again before deciding which one is wrong ([RFC 00001](../../docs/rfc/00001-fixtures-as-test-data-source.md#outside-validation)).

## Setup

Python 3.11 or later. From the repo root:

```sh
python -m venv .venv
.venv/bin/pip install -r scripts/fixtures-check/requirements.txt    # Windows: .venv\Scripts\pip
```

Activate the environment (`source .venv/bin/activate`, or `.venv\Scripts\activate` on Windows) before running the check.

## Run

```sh
pnpm fixtures:check                                         # all of fixtures/x12/
python scripts/fixtures-check/check.py path/to/dir file.x12   # or chosen files and folders
```

It prints each file's result and time, then a summary; with `--quiet`, only the files with the wrong result and the summary. When a file has the wrong result, it also prints pyx12's errors. It exits with 1 if any file has the wrong result.

## Many seeds

The many-seed property test ([RFC 00002](../../docs/rfc/00002-x12-834-faker.md), decision 10B) builds every scenario with many seeds, not just its own, and checks the files in one batch:

```sh
pnpm fixtures:seeds /tmp/seeds                         # seeds 1 to 500 of every scenario, into /tmp/seeds/valid/
pnpm fixtures:seeds /tmp/seeds-n --from 501 --count 500 # or a range of your choice
pnpm fixtures:check --quiet /tmp/seeds
```

`fixtures:seeds` refuses a folder whose `valid/` already holds files, so a batch never mixes in an older run. A scenario that pins every value (`add-subscriber-alone`) gives one file, not one per seed. The files aren't committed.

| Where                                    | Seeds per scenario            | pyx12 time  |
| ---------------------------------------- | ----------------------------- | ----------- |
| Vitest (`seeds.test.ts`), every PR       | 500, without pyx12            | none; ~4 s  |
| CI `fixtures` job, every PR              | 1 to 500                      | about 3 min |
| `nightly.yml`, every night and on demand | 500, from a new seed each run | about 3 min |

A failing run prints the files that failed; their names give the scenario and seed (`<scenario>.seed-<n>.x12`), and the build step's log gives the range to rebuild.

## Reasons for invalid files

For an invalid file, pyx12 must report exactly one error, and it must be the one the `.error.json` records. The `REASONS` table in `check.py` maps each `kind` to where pyx12 reports it (file, interchange, group, transaction, segment or element), its pyx12 error code and a pattern for its message, with the expected and actual values, and the element, filled in. A segment's `SEG_8_has_data_element_errors` isn't counted when the segment has an element error: it only sums up the element errors under it, as IK3 code 8 does for the IK4s in a 999.

Each file is read as latin-1, as pyx12 reads a path itself, so every byte reaches pyx12. A file that doesn't start with `ISA`, such as one with a UTF-8 BOM in front, isn't read as X12 at all: pyx12 writes no report and only logs why. Each error it logs is then a `file` error with no code (`-`).

| `kind`                                | Level       | Code                              | pyx12 message                                                     |
| ------------------------------------- | ----------- | --------------------------------- | ----------------------------------------------------------------- |
| `se-count-mismatch`                   | transaction | `4`                               | `SE count of <actual> for SE02=… is wrong. I count <expected>`    |
| `ge-count-mismatch`                   | group       | `5`                               | `GE count of <actual> for GE02=… is wrong. I count <expected>`    |
| `iea-count-mismatch`                  | interchange | `ISA_021_invalid_group_count`     | `IEA count for IEA02=… is wrong` (without the counts)             |
| `interchange-control-number-mismatch` | interchange | `ISA_001_control_number_mismatch` | `IEA id=<actual> does not match ISA id=<expected>`                |
| `group-control-number-mismatch`       | group       | `4`                               | `GE id=<actual> does not match GS id=<expected>`                  |
| `transaction-control-number-mismatch` | transaction | `3`                               | `SE id=<actual> does not match ST id=<expected>`                  |
| `truncated`                           | interchange | `ISA_023_premature_eof`           | `Mandatory segment "Interchange Control Trailer" (IEA=…) missing` |
| `unknown-segment`                     | segment     | `SEG_1_segment_not_found`         | `Segment <actual>… not found. Started at …`                       |
| `invalid-code`                        | element     | `ELE_7_invalid_code`              | `(<actual>) is not a valid code for … (<element>)`                |
| `bom`                                 | file        | `-`                               | `"…" does not look like an X12 data file`                         |

A file whose sidecar is missing, or whose `kind` isn't in the table, fails. When the faker gets a new `ErrorKind`, add its row here and in `REASONS`.

The `x12valid` command that comes with pyx12 doesn't work for this: it exits with 1 even when a file passes, and it writes a `.997` file next to each input.

## Speed

Measured 2026-12-10 on a Windows laptop (Intel 11th gen), Python 3.12, pyx12 4.1.0. The file was `add-subscriber-alone.x12`, 18 segments, copied 500 times:

- about 0.2 s to start Python and import pyx12, once per run
- **40–75 ms per file**, about 60 ms on average; 500 files took 32 s
- the time didn't grow over the run

Larger files will take longer. Measured again for the many-seed test (step 28 of the [thin-slice plan](../../docs/plans/x12-834-faker-thin-slice.md)), same laptop: the 8 scenarios × 500 seeds, 4,000 files of 18 to 86 segments, took 229 s, about 57 ms per file, and all passed. Building them takes about 4 s.
