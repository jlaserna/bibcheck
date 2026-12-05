# Git

## Git LFS


Videos and archives are stored in Git LFS, and so is any other binary larger
than `lfs_max_kb` in `repo.toml` (see `.gitattributes`). Small binaries
(figures, test data) stay in plain Git, so the package and CI build without
LFS. CI fails if a binary that must be in LFS is not.

## Branches

| Branch | Purpose |
| :--- | :--- |
| `main` | Always builds, passes its tests and could be released. Changes arrive through pull requests once CI is green. There is no `develop`: `main` is the integration branch. |
| `feat/<topic>` | A new feature |
| `fix/<topic>` | A bug fix |
| `chore/release-X.Y.Z` | Preparing a release ([software workflow](software-workflow.md#versions-and-releases)) |
| `docs/<topic>` | Documentation only |
| `chore/<topic>` | Tooling and maintenance |
| `thesis/<name>` | A student's work |

Delete a branch once it is merged.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), with the part of
the code it touches as scope:

```
<type>(<scope>): <imperative summary>

Why the change was needed and anything the diff does not say.
```

- **Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `chore`.
- **Scopes:** the module or component touched (`core`, `python`, `cli`,
  `ci`, `docs`, `tools`).
- English, imperative mood, subject up to 72 characters.
- Generated files are committed together with the sources and configurations
  that produce them.

## Releases and tags



One annotated tag per release, `vMAJOR.MINOR.PATCH` on `main`, following
[semantic versioning](https://semver.org/). The steps are in the
[software workflow](software-workflow.md#versions-and-releases).
