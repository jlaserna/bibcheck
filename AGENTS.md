# AGENTS.md

Operational notes for anyone, human or coding agent, changing this repository.
The rules every project shares are in [docs/conventions](docs/conventions/README.md);
this file adds what is specific to bibcheck.

## Read this first

1. **Start at [docs/status.md](docs/status.md):** where the work stands and
   what comes next.
2. **`main` is always releasable.** Work on a topic branch and merge through
   a pull request once CI is green ([git](docs/conventions/git.md#branches)).
3. **Every change keeps the tests green and adds the test that proves it.**
4. **Run `pre-commit run --all-files`** before every commit (it includes
   `python tools/validate_repo.py`).

## Repository map

See the layout table in [README.md](README.md) and
[docs/conventions/layout.md](docs/conventions/layout.md). Project facts the
tools read (package, test folders, exceptions) are in [repo.toml](repo.toml).

## Project-specific rules

<!-- Invariants, limits and gotchas that apply only to this project. -->

## Verify before you commit

```bash
pre-commit run --all-files             # formatters, linters, repository checks
# ...and the command that runs the tests
```
