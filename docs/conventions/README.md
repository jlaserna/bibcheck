# Conventions

The standard every project generated from project-template follows. These
pages are managed by the template: change them there and run `copier update`,
never here.

| Page | Answers |
| :--- | :--- |
| [layout.md](layout.md) | Where does each kind of file go? |
| [naming.md](naming.md) | How are files and folders named? |
| [git.md](git.md) | LFS, branches, commits, releases and tags |
| [software-workflow.md](software-workflow.md) | Tests, checks, licensing and releases |

## Principles

1. **Same question, same place.** Every project answers "how do I run the
   tests?", "why did we decide this?" or "which commit produced this
   result?" from the same path.
2. **One project, one repository.** The code, its tests and
   documentation live together. Papers are
   the exception: each one has its own repository, synced with Overleaf, and
   [`docs/publications.md`](../publications.md) links to it.
3. **Sources in Git, outputs generated.** Whatever a tool can rebuild (figures, tables,
   results, packages) is produced by a script or
   an export into a known place, and nobody edits it by hand.
4. **Git is the history.** No versions in file names, no `_old` folders, no
   copies "just in case".
5. **English** for every name, document, comment and commit.
6. **The tools check the rules.** `python tools/validate_repo.py` runs in CI
   on every push; what it cannot check yet is written here.
