"""Validate X12 fixtures with pyx12, all in one process.

Every file under a `valid/` folder must pass. Every file under an
`invalid/` folder must fail for the reason its `.error.json` sidecar
records: pyx12 must report exactly one error, and `REASONS` maps the
sidecar's `kind` to the level, code and message pyx12 reports for it.

Usage: python scripts/fixtures-check/check.py [--quiet] [path ...]

Each path is a `.x12` file or a folder searched recursively. The default
is the repo's `fixtures/x12/`. Prints each file's result and time, then a
summary; with `--quiet`, only the files with the wrong result and the
summary. Exits with 1 if any file has the wrong result.
"""

from __future__ import annotations

import argparse
import io
import json
import logging
import re
import sys
import time
from pathlib import Path
from typing import Any, NamedTuple

import pyx12.params
import pyx12.x12n_document

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ROOT = REPO_ROOT / "fixtures" / "x12"

# The code of an error pyx12 only logs, for a file it can't read as X12.
NO_CODE = "-"


class Reason(NamedTuple):
    """What pyx12 reports for one `.error.json` kind."""

    level: str  # file, interchange, group, transaction, segment or element
    code: str  # pyx12's err_cde at that level; NO_CODE at the file level
    message: str  # a regex; {expected} and {actual} are filled in, escaped


# G5: each `.error.json` kind (the faker's `ErrorKind`) and how pyx12 4.1
# reports it. A kind that isn't here can't be checked, so its files fail.
REASONS: dict[str, Reason] = {
    # AK5/IK5 code 4: number of included segments doesn't match actual count.
    "se-count-mismatch": Reason(
        "transaction",
        "4",
        r"SE count of {actual} for SE02=\S+ is wrong\. I count {expected}",
    ),
    # AK9 code 5: number of included transaction sets doesn't match actual count.
    "ge-count-mismatch": Reason(
        "group",
        "5",
        r"GE count of {actual} for GE02=\S+ is wrong\. I count {expected}",
    ),
    # TA1 code 021: invalid number of included groups. pyx12 doesn't say
    # the counts, so the message can't be matched against them.
    "iea-count-mismatch": Reason(
        "interchange",
        "ISA_021_invalid_group_count",
        r"IEA count for IEA02=\S+ is wrong",
    ),
    # TA1 code 001: the interchange control numbers in the header and
    # trailer don't match.
    "interchange-control-number-mismatch": Reason(
        "interchange",
        "ISA_001_control_number_mismatch",
        r"IEA id={actual} does not match ISA id={expected}",
    ),
    # AK9 code 4: group control number in GE doesn't match the GS.
    "group-control-number-mismatch": Reason(
        "group",
        "4",
        r"GE id={actual} does not match GS id={expected}",
    ),
    # AK5/IK5 code 3: transaction set control number in the header and
    # trailer don't match.
    "transaction-control-number-mismatch": Reason(
        "transaction",
        "3",
        r"SE id={actual} does not match ST id={expected}",
    ),
    # IK3 code 1: unrecognized segment ID. pyx12 says where in the guide it
    # started looking for it.
    "unknown-segment": Reason(
        "segment",
        "SEG_1_segment_not_found",
        r"Segment {actual}\S* not found\.\s+Started at \S+",
    ),
    # IK4 code 7: invalid code value. pyx12 names the element; its IK3 code 8
    # roll-up is left out (errors_in).
    "invalid-code": Reason(
        "element",
        "ELE_7_invalid_code",
        r"\({actual}\) is not a valid code for .+ \({element}\)",
    ),
    # TA1 code 023: premature end of file. The cut stays inside the IEA, so
    # this is the only error; the message names ISA13, not the lengths.
    "truncated": Reason(
        "interchange",
        "ISA_023_premature_eof",
        r'Mandatory segment "Interchange Control Trailer" \(IEA=\S+\) missing',
    ),
    # No 999 code: a file that doesn't start with "ISA" isn't read as X12 at
    # all. pyx12 logs it and writes no report (validate).
    "bom": Reason(
        "file",
        NO_CODE,
        r'".*" does not look like an X12 data file',
    ),
}


# pyx12's segment error that only says the segment has element errors.
ROLL_UP = "SEG_8_has_data_element_errors"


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


def validate(
    path: Path, param: pyx12.params.ParamsBase, log: Collect
) -> tuple[bool, list[tuple[str, str, str]]]:
    """pyx12's verdict, and every error it reports as (level, code, message).

    The file is read as latin-1, as pyx12 reads a path itself, so every byte
    reaches pyx12, a BOM included. When pyx12 can't read the file as X12 it
    writes no report, only logs why; each error it logs is then a file-level
    error with no code.
    """
    log.messages.clear()
    # pyx12 writes a 997/999 acknowledgement; keep it in memory.
    ack = io.StringIO()
    report = io.StringIO()
    with path.open(encoding="latin-1", newline="") as src:
        passed = pyx12.x12n_document.x12n_document(
            param=param, src_file=src, fd_997=ack, fd_html=None, fd_json=report
        )
    text = report.getvalue()
    if text:
        return passed, errors_in(json.loads(text))
    logged = [m.removeprefix("ERROR: ") for m in log.messages if m.startswith("ERROR: ")]
    return passed, [("file", NO_CODE, m) for m in logged]


def errors_in(report: dict[str, Any]) -> list[tuple[str, str, str]]:
    """Flattens pyx12's JSON error report.

    A segment's SEG_8 ("Segment has data element errors") only sums up the
    element errors under it, as IK3 code 8 does for the IK4s in a 999, so it
    is left out when the segment has an element error.
    """
    found: list[tuple[str, str, str]] = []

    def add(level: str, node: dict[str, Any], skip: str | None = None) -> None:
        for e in node.get("errors", []):
            if str(e["err_cde"]) != skip:
                found.append((level, str(e["err_cde"]), str(e["err_str"])))

    for isa in report.get("interchanges", []):
        add("interchange", isa)
        for gs in isa.get("groups", []):
            add("group", gs)
            for st in gs.get("transactions", []):
                add("transaction", st)
                for seg in st.get("segments", []):
                    rolled_up = any(e.get("errors") for e in seg.get("elements", []))
                    add("segment", seg, ROLL_UP if rolled_up else None)
                    for ele in seg.get("elements", []):
                        add("element", ele)
    return found


def wrong_reason(path: Path, errors: list[tuple[str, str, str]]) -> str | None:
    """Why an invalid file's errors don't match its `.error.json`, or None."""
    sidecar = path.with_name(path.name.removesuffix(".x12") + ".error.json")
    if not sidecar.is_file():
        return f"no {sidecar.name} next to it"
    error = json.loads(sidecar.read_text(encoding="utf-8"))["error"]
    reason = REASONS.get(error["kind"])
    if reason is None:
        return f"kind '{error['kind']}' has no pyx12 mapping in REASONS"
    message = reason.message.format(
        expected=re.escape(str(error["expected"])),
        actual=re.escape(str(error["actual"])),
        element=re.escape(str(error.get("element", ""))),
    )
    wanted = f"{reason.level} error {reason.code} matching /{message}/"
    if len(errors) != 1:
        return f"expected only the {wanted}; pyx12 reported {len(errors)} errors"
    level, code, text = errors[0]
    if (level, code) != (reason.level, reason.code) or not re.fullmatch(message, text):
        return f"expected the {wanted}"
    return None


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Validate X12 fixtures with pyx12.")
    parser.add_argument("paths", nargs="*", help=".x12 files or folders")
    parser.add_argument(
        "--quiet", action="store_true", help="print only wrong results and the summary"
    )
    args = parser.parse_args(argv)
    files = find_files(args.paths)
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
        passed, errors = validate(path, param, log)
        elapsed = time.perf_counter() - t0
        times.append(elapsed)
        ms = f"{elapsed * 1000:.0f} ms"
        problem = None
        if passed != expected:
            problem = f"expected to {'pass' if expected else 'fail'}"
        elif not expected:
            problem = wrong_reason(path, errors)
        if problem is None:
            result = "passes" if passed else "fails for its recorded reason"
            if not args.quiet:
                print(f"ok   {display(path)} ({result}, {ms})")
        else:
            wrong += 1
            print(f"FAIL {display(path)}: {problem} ({ms})")
            for level, code, text in errors:
                print(f"       {level} {code}: {text}")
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
