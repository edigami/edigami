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

It prints each file's result and time, then a summary. When a file has the wrong result, it also prints pyx12's errors. It exits with 1 if any file has the wrong result.

## Reasons for invalid files

For an invalid file, pyx12 must report exactly one error, and it must be the one the `.error.json` records. The `REASONS` table in `check.py` maps each `kind` to where pyx12 reports it (interchange, group, transaction, segment or element), its pyx12 error code and a pattern for its message, with the expected and actual values filled in:

| `kind`                          | Level       | Code | pyx12 message                                                  |
| ------------------------------- | ----------- | ---- | -------------------------------------------------------------- |
| `se-count-mismatch`             | transaction | `4`  | `SE count of <actual> for SE02=… is wrong. I count <expected>` |
| `group-control-number-mismatch` | group       | `4`  | `GE id=<actual> does not match GS id=<expected>`               |

A file whose sidecar is missing, or whose `kind` isn't in the table, fails. When the faker gets a new `ErrorKind`, add its row here and in `REASONS`.

The `x12valid` command that comes with pyx12 doesn't work for this: it exits with 1 even when a file passes, and it writes a `.997` file next to each input.

## Speed

Measured 2026-12-10 on a Windows laptop (Intel 11th gen), Python 3.12, pyx12 4.1.0. The file was `add-subscriber-alone.x12`, 18 segments, copied 500 times:

- about 0.2 s to start Python and import pyx12, once per run
- **40–75 ms per file**, about 60 ms on average; 500 files took 32 s
- the time didn't grow over the run

Larger files will take longer. Step 28 of the [thin-slice plan](../../docs/plans/x12-834-faker-thin-slice.md) uses these numbers to choose how many seeds to check, and how often.
