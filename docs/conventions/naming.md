# Naming

`tools/validate_repo.py` enforces the rules marked ✔; known exceptions are
listed under `[validate] allow` in `repo.toml`.

## General rules

1. ✔ **ASCII only**: letters, digits, `_`, `-` and `.`. No spaces, accents or
   other symbols in any file or folder name.
2. **English** for every name and description.
3. **No versions in names** (`_v2`, `_final`, `_old`): Git is the history.
4. **Code follows its language**: what its tools and style guides expect
   (`snake_case.py` modules and functions, `PascalCase` classes, C++ files as
   its existing code and `.clang-format` set them). Folders in lower case.

## Documents (docs/)

| Kind | Pattern | Example |
| :--- | :--- | :--- |
| Decision | `decisions/DD-NNN-short-title.md` | `DD-002-graph-backend.md` |
| Diagram | `system/<subject>.drawio` with its exported `.pdf` or `.png` next to it | `system/architecture.drawio`, `system/architecture.png` |
| Media | `media/lower-case-with-hyphens.png` | `media/pipeline-overview.png` |
| Any other page | `lower-case-with-hyphens.md` | `benchmark-protocol.md` |

`README.md`, `CHANGELOG.md`, `AGENTS.md`, `CLAUDE.md` and `LICENSE` keep
their usual names.
