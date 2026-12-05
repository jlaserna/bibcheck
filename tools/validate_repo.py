#!/usr/bin/env python3
"""Repository checks (managed by project-template: improve them there).

Fast checks, run in CI without downloading Git LFS content:
  lfs      binary files are committed as Git LFS pointers: every one in a
           robot; videos, archives and anything above [validate] lfs_max_kb
           in the other kinds
  naming   paths are ASCII without spaces; in a robot, CAD, manufacturing and
           datasheet names follow docs/conventions/naming.md
  project  (robot) the Inventor project file contains only relative paths below it
  links    relative links in Markdown files point to tracked files or folders
  code     (library, experiment) there are tests; CITATION.cff and CHANGELOG.md
           know the latest release tag
  results  (experiment) every results/<run>/ has a README.md; data/ only
           versions its README.md

Deep check, local only (needs `git lfs pull`):
  --deep   (robot) reads the references stored in every assembly, presentation
           and drawing: a referenced file that is not in the repository, or a
           reference through a legacy location, is an error; custom parts no
           assembly uses are listed as warnings.

Project facts and documented exceptions live in repo.toml.

    python tools/validate_repo.py            fast checks, exit 1 on error
    python tools/validate_repo.py --deep     + CAD references
"""
from __future__ import annotations

import argparse
import fnmatch
import re
import struct
import subprocess
import sys
import tomllib
from pathlib import Path, PurePosixPath
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "repo.toml"

BINARY_EXT = {
    "ipt", "iam", "ipn", "idw", "dwg",
    "stp", "step", "igs", "iges", "x_t", "x_b", "sat", "sldprt", "sldasm", "f3d",
    "stl", "3mf", "obj", "ply", "dxf", "gcode", "x3g", "s3g",
    "pcbdoc", "schdoc", "pcblib", "schlib", "intlib", "bomdoc", "prjpcbvariants", "harness", "pcbdwf",
    "pdf", "png", "jpg", "jpeg", "gif", "webp", "mp4", "mov",
    "xlsx", "xls", "docx", "pptx", "zip", "7z",
}
CAD_EXT = {"ipt", "iam", "ipn", "idw"}
MESH_EXT = {"stl", "3mf", "step", "stp"}
LFS_POINTER_PREFIX = b"version https://git-lfs.github.com/spec/v1"
LFS_ALWAYS = {"mp4", "mov", "zip", "7z", "gz"}   # in LFS in every kind of project

SAFE_PATH = re.compile(r"^[A-Za-z0-9_.\-/]+$")
UPPER_NAME = re.compile(r"^[A-Z0-9_.\-]+$")
DATASHEET = re.compile(r"^[A-Z0-9]+_[A-Za-z0-9][A-Za-z0-9_.\-]*\.pdf$")
PURCHASED_CATEGORIES = {"fasteners", "motion", "electronics", "power", "misc", "content-center"}
KEEP_FILES = {".gitkeep", "README.md"}


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, check: str, msg: str) -> None:
        self.errors.append(f"[{check}] {msg}")

    def warn(self, check: str, msg: str) -> None:
        self.warnings.append(f"[{check}] {msg}")


def git(*args: str) -> str:
    return subprocess.run(
        ["git", "-c", "core.quotepath=off", *args],
        cwd=ROOT, check=True, capture_output=True, text=True, encoding="utf-8",
    ).stdout


def tracked_files() -> list[str]:
    return [p for p in git("ls-files", "-z").split("\0") if p and (ROOT / p).exists()]


def load_config() -> dict:
    if not CONFIG.exists():
        sys.exit(f"missing {CONFIG.name}: every project generated from project-template has one")
    with CONFIG.open("rb") as f:
        return tomllib.load(f)


def load_allowlist(cfg: dict) -> dict[str, list[str]]:
    """{check: [glob, ...]} from `[validate] allow`, entries "<check> <glob>  # reason"."""
    rules: dict[str, list[str]] = {}
    for raw in cfg.get("validate", {}).get("allow", []):
        line = raw.split("#", 1)[0].strip()
        if line:
            check, _, pattern = line.partition(" ")
            rules.setdefault(check, []).append(pattern.strip())
    return rules


def allowed(rules: dict[str, list[str]], check: str, path: str) -> bool:
    return any(fnmatch.fnmatchcase(path, pat) for pat in rules.get(check, []))


def extension(path: str) -> str:
    name = PurePosixPath(path).name.lower()
    return name.rsplit(".", 1)[-1] if "." in name else ""


def upper_ok(name: str) -> bool:
    """UPPER_CASE, with a lower-case x allowed between digits (M2x20, 4x2.1x2)."""
    return bool(UPPER_NAME.match(re.sub(r"(?<=\d)x(?=\d)", "X", name)))


# --- checks ------------------------------------------------------------------

def check_lfs(cfg: dict, rules: dict[str, list[str]], report: Report) -> None:
    """Binary files that must be in LFS are stored as LFS pointers in the index."""
    robot = cfg["project"].get("kind", "robot") == "robot"
    max_bytes = int(cfg.get("validate", {}).get("lfs_max_kb", 0)) * 1024
    entries: dict[str, list[str]] = {}
    for line in git("ls-files", "-s", "-z").split("\0"):
        if not line:
            continue
        meta, path = line.split("\t", 1)
        mode, sha, _stage = meta.split()
        if mode != "160000" and extension(path) in BINARY_EXT and not allowed(rules, "lfs", path):
            entries.setdefault(sha, []).append(path)
    if not entries:
        return
    proc = subprocess.run(
        ["git", "cat-file", "--batch"], cwd=ROOT, check=True,
        input="\n".join(entries).encode() + b"\n", capture_output=True,
    )
    out, pos = proc.stdout, 0
    for sha in entries:
        header_end = out.index(b"\n", pos)
        size = int(out[pos:header_end].split()[2])
        content = out[header_end + 1:header_end + 1 + size]
        pos = header_end + 1 + size + 1
        if content.startswith(LFS_POINTER_PREFIX):
            continue
        for path in entries[sha]:
            if robot or extension(path) in LFS_ALWAYS:
                report.error("lfs", f"binary file not stored in Git LFS: {path}")
            elif max_bytes and size > max_bytes:
                report.error("lfs", f"binary file over {max_bytes // 1024} KiB not stored in Git LFS: {path}")


def check_naming(files: list[str], cfg: dict, rules: dict[str, list[str]], report: Report) -> None:
    robot = cfg["project"].get("kind", "robot") == "robot"
    code = cfg["project"].get("code", "")
    mech = cfg.get("mechanical", {})
    modules: dict[str, str] = mech.get("modules", {})
    project_file = PurePosixPath(mech.get("project", f"mechanical/{code}.ipj")).name
    boards = set(cfg.get("electronics", {}).get("boards", []))
    custom = {folder: re.compile(rf"^{code}_{mod}_[A-Z0-9_.\-]+\.(ipt|iam|ipn|idw)$")
              for folder, mod in modules.items()}
    top = re.compile(rf"^{code}_TOP\.(iam|ipn|idw)$")
    seen_modules: set[str] = set()

    for path in files:
        if allowed(rules, "naming", path):
            continue
        if not SAFE_PATH.match(path):
            report.error("naming", f"path contains spaces, accents or symbols: {path}")
            continue
        parts = PurePosixPath(path).parts
        name, ext = parts[-1], extension(path)

        if not robot:
            continue
        if parts[0] == "mechanical" and len(parts) == 2:
            if ext in CAD_EXT and not top.match(name):
                report.error("naming", f"only the top assembly ({code}_TOP.*) sits at the root of mechanical/: {path}")
            elif ext == "ipj" and name != project_file:
                report.error("naming", f"Inventor project must be {project_file}: {path}")
        elif parts[0] == "mechanical":
            folder = parts[1]
            if folder == "purchased":
                if len(parts) == 3:
                    if name not in KEEP_FILES:
                        report.error("naming", f"purchased parts go in a category folder ({', '.join(sorted(PURCHASED_CATEGORIES))}): {path}")
                    continue
                if parts[2] not in PURCHASED_CATEGORIES:
                    report.error("naming", f"unknown purchased category '{parts[2]}': {path}")
                    continue
                item = parts[3]
                stem = item.rsplit(".", 1)[0] if item == name else item
                if item not in KEEP_FILES and not upper_ok(stem):
                    report.error("naming", f"purchased part names are UPPER_CASE: {path}")
                if name.startswith(code + "_"):
                    report.error("naming", f"custom {code}_ part stored in purchased/: {path}")
            elif folder == "ecad":
                if boards and len(parts) > 3 and parts[2] not in boards:
                    report.error("naming", f"ecad/{parts[2]} is not a board listed in repo.toml [electronics] boards: {path}")
            elif folder == "scripts":
                continue
            elif folder in custom:
                seen_modules.add(folder)
                if ext in CAD_EXT and not custom[folder].match(name):
                    report.error("naming", f"files in {folder}/ are {code}_{modules[folder]}_<DESCRIPTION>.<ext>: {path}")
            else:
                report.error("naming", f"unknown folder mechanical/{folder}/: add it to [mechanical.modules] in repo.toml: {path}")
        elif parts[0] == "manufacturing" and parts[1] != "pcb" and ext in MESH_EXT:
            if not name.startswith(code + "_"):
                report.error("naming", f"manufacturing files take the name of their part ({code}_...): {path}")
        elif path.startswith("docs/datasheets/") and ext == "pdf":
            if not DATASHEET.match(name):
                report.error("naming", f"datasheets are <VENDOR>_<MPN>.pdf: {path}")
        elif parts[0] == "electronics" and len(parts) > 2:
            if boards and parts[1] not in boards:
                report.error("naming", f"electronics/{parts[1]} is not a board listed in repo.toml [electronics] boards: {path}")

    for folder in sorted(set(modules) - seen_modules if robot else []):
        report.warn("naming", f"module '{folder}' is in repo.toml but mechanical/{folder}/ has no tracked file")


def check_project(files: list[str], cfg: dict, report: Report) -> None:
    code = cfg["project"].get("code", "")
    ipj = cfg.get("mechanical", {}).get("project", f"mechanical/{code}.ipj")
    if ipj not in files:
        if (ROOT / "mechanical").exists():
            report.error("project", f"missing Inventor project file {ipj}")
        return
    raw = (ROOT / ipj).read_bytes()
    if raw.startswith(LFS_POINTER_PREFIX):
        report.error("project", f"{ipj} must not be stored in Git LFS")
        return
    text = raw.decode("utf-16") if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else raw.decode("utf-8", "replace")
    for m in re.finditer(r"<Path>([^<]*)</Path>", text):
        value = m.group(1)
        if re.match(r"^[A-Za-z]:[\\/]|^\\\\", value):
            report.error("project", f"absolute path in {ipj}: {value}")
        elif ".." in re.split(r"[\\/]", value):
            report.error("project", f"'..' is ignored by Inventor in project paths, {ipj}: {value}")


def check_links(files: list[str], report: Report) -> None:
    tracked = set(files)
    tracked_dirs: set[str] = set()
    for f in files:
        tracked_dirs.update(str(a) for a in PurePosixPath(f).parents)
    link = re.compile(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
    for md in (f for f in files if f.lower().endswith(".md")):
        text = (ROOT / md).read_text(encoding="utf-8", errors="replace")
        text = re.sub(r"```.*?```", "", text, flags=re.S)
        text = re.sub(r"`[^`\n]*`", "", text)
        for target in link.findall(text):
            if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("#"):
                continue
            rel = unquote(target.split("#", 1)[0])   # links may encode spaces as %20
            if not rel:
                continue
            stack: list[str] = []
            for part in (PurePosixPath(md).parent / rel).parts:
                if part == "..":
                    if stack:
                        stack.pop()
                elif part != ".":
                    stack.append(part)
            norm = "/".join(stack).rstrip("/")
            if norm and norm not in tracked and norm not in tracked_dirs:
                report.error("links", f"{md}: broken link -> {target}")


def latest_tag() -> str | None:
    try:
        return git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*").strip() or None
    except subprocess.CalledProcessError:
        return None


def check_code(files: list[str], cfg: dict, report: Report) -> None:
    """Software kinds: tests exist, and the release metadata knows the latest tag."""
    folders = cfg.get("code", {}).get("tests", ["tests"])
    prefixes = tuple(d.rstrip("/") + "/" for d in folders)
    if not any(f.startswith(prefixes) for f in files):
        report.warn("code", f"no tracked file under the test folders of repo.toml [code] tests: {folders}")
    tag = latest_tag()
    if not tag:
        return
    version = tag[1:]
    if "CITATION.cff" in files:
        text = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
        m = re.search(r"^version:\s*[\"']?([^\"'\s]+)", text, re.M)
        if not m or m.group(1) != version:
            report.warn("code", f"CITATION.cff version is {m.group(1) if m else 'missing'}, latest release tag is {tag}")
    if "CHANGELOG.md" in files:
        text = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
        if not re.search(rf"^## \[{re.escape(version)}\]", text, re.M):
            report.warn("code", f"CHANGELOG.md has no section for the latest release tag {tag}")


def check_results(files: list[str], report: Report) -> None:
    """Experiments: every run folder explains itself, and data/ stays out of Git."""
    runs = {PurePosixPath(f).parts[1] for f in files
            if f.startswith("results/") and len(PurePosixPath(f).parts) > 2}
    for run in sorted(runs):
        if f"results/{run}/README.md" not in files:
            report.error("results", f"results/{run}/ has no README.md saying which commit, configuration and command produced it")
    for f in files:
        if f.startswith("data/") and f not in ("data/README.md", "data/.gitkeep"):
            report.error("results", f"data/ is not versioned (only its README.md): {f}")


# --- deep check: references stored in Inventor files --------------------------

def cfb_streams(data: bytes) -> list[bytes]:
    """Streams of a Compound File Binary (OLE2) container, following [MS-CFB].

    Inventor files are CFB containers: their streams are split in sectors, so
    strings must be searched in the reassembled streams, not in the raw file.
    Returns [data] if the file is not a CFB container.
    """
    if data[:8] != b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        return [data]
    sec = 1 << struct.unpack_from("<H", data, 30)[0]
    mini_sec = 1 << struct.unpack_from("<H", data, 32)[0]
    first_dir, = struct.unpack_from("<I", data, 48)
    cutoff, first_minifat, _n_minifat, first_difat, n_difat = struct.unpack_from("<IIIII", data, 56)
    end = 0xFFFFFFFE

    def sector(i: int) -> bytes:
        return data[(i + 1) * sec:(i + 2) * sec]

    difat = list(struct.unpack_from("<109I", data, 76))
    nxt = first_difat
    for _ in range(n_difat):
        if nxt >= end:
            break
        s = sector(nxt)
        difat += struct.unpack_from(f"<{sec // 4 - 1}I", s)
        nxt, = struct.unpack_from("<I", s, sec - 4)
    fat: list[int] = []
    for i in difat:
        if i < end:
            fat += struct.unpack(f"<{sec // 4}I", sector(i))

    def chain(start: int, table: list[int], read) -> bytes:
        out, i, guard = bytearray(), start, 0
        while i < end and i < len(table) and guard <= len(table):
            out += read(i)
            i, guard = table[i], guard + 1
        return bytes(out)

    directory = chain(first_dir, fat, sector)
    minifat_raw = chain(first_minifat, fat, sector) if first_minifat < end else b""
    minifat = list(struct.unpack(f"<{len(minifat_raw) // 4}I", minifat_raw))
    entries = []
    for off in range(0, len(directory) - 127, 128):
        etype = directory[off + 66]
        start, size = struct.unpack_from("<IQ", directory, off + 116)
        entries.append((etype, start, size))
    if not entries:
        return [data]
    _root_type, root_start, root_size = entries[0]
    ministream = chain(root_start, fat, sector)[:root_size]
    streams = []
    for etype, start, size in entries[1:]:
        if etype != 2:  # 2 = stream
            continue
        if size < cutoff:
            raw = chain(start, minifat, lambda i: ministream[i * mini_sec:(i + 1) * mini_sec])
        else:
            raw = chain(start, fat, sector)
        streams.append(raw[:size])
    return streams


def deep_scan(files: list[str], cfg: dict, report: Report) -> None:
    """Heuristic scan of Inventor binaries for the file references they store."""
    code = cfg["project"]["code"]
    markers = [m.lower() for m in cfg.get("validate", {}).get("legacy_markers", [])]
    pattern = re.compile(rb"(?:[\x20-\x7e\xa0-\xff]\x00){4,260}?\.\x00(?:i\x00p\x00t\x00|i\x00a\x00m\x00)")
    cad = [f for f in files if f.startswith("mechanical/") and extension(f) in CAD_EXT]
    available = {PurePosixPath(f).name.lower() for f in cad}
    referenced: set[str] = set()
    for path in cad:
        data = (ROOT / path).read_bytes()
        if data.startswith(LFS_POINTER_PREFIX):
            report.warn("deep", "LFS content not downloaded; run `git lfs pull` first")
            return
        refs: set[str] = set()
        for stream in cfb_streams(data):
            refs |= {m.group(0).decode("utf-16-le", "ignore") for m in pattern.finditer(stream)}
        own = PurePosixPath(path).name.lower()
        for ref in refs:
            if re.search(r"[<>\"]", ref):      # embedded HTML (import reports) is metadata
                continue
            ref = re.split(r"[\x00-\x1f]", ref)[-1]
            if "\\" not in ref and "/" not in ref:  # bare names are display names, not references
                continue
            if re.search(r"[\\/]templates[\\/]", ref, re.I):  # the template a document was created from
                continue
            name = ref.replace("\\", "/").rsplit("/", 1)[-1].lower()
            if not name or name == own:
                continue
            referenced.add(name)
            if extension(path) in {"iam", "ipn", "idw"}:
                if any(m in ref.lower() for m in markers):
                    report.error("deep", f"{path} references a legacy location: {ref}")
                if name not in available:
                    report.error("deep", f"{path} references a file that is not in the repository: {ref}")
    standalone = tuple(f"mechanical/{m}/" for m in cfg.get("mechanical", {}).get("standalone", []))
    for path in cad:
        name = PurePosixPath(path).name
        if path.startswith(standalone):     # made for the robot but not part of it (jigs, fixtures)
            continue
        if name.startswith(code + "_") and not name.startswith(f"{code}_TOP") and name.lower() not in referenced:
            report.warn("deep", f"custom part not used by any assembly: {path}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--deep", action="store_true", help="robot: also scan CAD references (needs git lfs pull)")
    args = parser.parse_args()

    cfg = load_config()
    files = tracked_files()
    rules = load_allowlist(cfg)
    report = Report()

    kind = cfg["project"].get("kind", "robot")
    check_lfs(cfg, rules, report)
    check_naming(files, cfg, rules, report)
    check_links(files, report)
    if kind == "robot":
        check_project(files, cfg, report)
        if args.deep:
            deep_scan(files, cfg, report)
    else:
        check_code(files, cfg, report)
    if kind == "experiment":
        check_results(files, report)

    for w in report.warnings:
        print(f"WARNING {w}")
    for e in report.errors:
        print(f"ERROR   {e}")
    print(f"\n{len(files)} tracked files checked: {len(report.errors)} error(s), {len(report.warnings)} warning(s).")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())
