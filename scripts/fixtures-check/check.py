"""Validate X12 fixtures with pyx12, all in one process.

Every file under a `valid/` folder must pass. Every file under an
`invalid/` folder must fail. Checking that it fails for its recorded
reason comes later, with the `.error.json` sidecars.

Usage: python scripts/fixtures-check/check.py [path ...]

Each path is a `.x12` file or a folder searched recursively. The default
is the repo's `fixtures/x12/`. Prints each file's result and time, then a
summary. Exits with 1 if any file has the wrong result.
"""

from __future__ import annotations

import io
import logging
import sys
import time
from pathlib import Path

import pyx12.params
import pyx12.x12n_document

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ROOT = REPO_ROOT / "fixtures" / "x12"


class Collect(logging.Handler):
    """Keeps pyx12's log messages so they are shown only for a wrong result."""

    def __init__(self) -> None:
        super().__init__(level=logging.INFO)
        self.messages: list[str] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.messages.append(f"{record.levelname}: {record.getMessage()}")


def find_files(args: list[str]) -> list[Path]:
    roots = [Path(a).resolve() for a in args] or [DEFAULT_ROOT]
    files: set[Path] = set()
    for root in roots:
        if root.is_file():
            files.add(root)
        elif root.is_dir():
            files.update(root.rglob("*.x12"))
        else:
            raise SystemExit(f"not found: {root}")
    return sorted(files)


def expectation(path: Path) -> bool | None:
    """True for `valid/`, False for `invalid/`, None for neither."""
    parts = path.parts
    if "invalid" in parts:
        return False
    if "valid" in parts:
        return True
    return None


def display(path: Path) -> str:
    try:
        return path.relative_to(REPO_ROOT).as_posix()
    except ValueError:
        return str(path)


def validate(path: Path, param: pyx12.params.ParamsBase, log: Collect) -> bool:
    log.messages.clear()
    # pyx12 writes a 997/999 acknowledgement; keep it in memory.
    ack = io.StringIO()
    with path.open(encoding="ascii", newline="") as src:
        return pyx12.x12n_document.x12n_document(
            param=param, src_file=src, fd_997=ack, fd_html=None
        )


def main(args: list[str]) -> int:
    files = find_files(args)
    if not files:
        print("no .x12 files found")
        return 1

    log = Collect()
    logger = logging.getLogger("pyx12")
    logger.addHandler(log)
    logger.setLevel(logging.INFO)
    logger.propagate = False
    param = pyx12.params.params()

    wrong = 0
    times: list[float] = []
    start = time.perf_counter()
    for path in files:
        expected = expectation(path)
        if expected is None:
            print(f"FAIL {display(path)}: not under a valid/ or invalid/ folder")
            wrong += 1
            continue
        t0 = time.perf_counter()
        passed = validate(path, param, log)
        elapsed = time.perf_counter() - t0
        times.append(elapsed)
        ms = f"{elapsed * 1000:.0f} ms"
        if passed == expected:
            print(f"ok   {display(path)} ({'passes' if passed else 'fails'}, {ms})")
        else:
            wrong += 1
            print(f"FAIL {display(path)}: expected to {'pass' if expected else 'fail'} ({ms})")
            for message in log.messages:
                print(f"       {message}")
    total = time.perf_counter() - start

    checked = len(times)
    summary = f"{checked} file(s) in {total:.2f} s"
    if checked > 1:
        # The first file also pays for loading pyx12's maps.
        rest = times[1:]
        summary += f"; first {times[0] * 1000:.0f} ms, then {sum(rest) / len(rest) * 1000:.0f} ms per file on average"
    print(summary)
    if wrong:
        print(f"{wrong} file(s) with the wrong result")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
