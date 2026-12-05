# Software workflow

How code is changed, checked and released in a library project.

## Layout of the code

The code keeps the layout its own tools expect (`src/`, `python/`,
`include/`, `cmake/`, `pyproject.toml`, `CMakeLists.txt`): the template does
not move it. What it asks for:

- **Tests** in `tests/` (or next to the code they test, as the language
  prefers), run in CI on every pull request.
- **Design and architecture** in [`docs/system/`](../system/README.md):
  diagrams with their editable source (`.drawio`) next to the exported figure.
- **Third-party code** as a Git submodule in `3rdparty/<name>/`, pinned to a
  commit; patches to it in `patches/`, applied by the build.

## Checks

- **pre-commit** (`.pre-commit-config.yaml`) runs the formatters and linters
  of the languages in use, `reuse lint` when the project has a licence, and
  `tools/validate_repo.py`. Install it once per clone: `pre-commit install`.
- **CI** runs the tests and the repository checks on every pull request and
  on `main`. A red `main` is fixed before anything else is merged.

## Licensing and REUSE

When the project has a licence, every file states it, following
[REUSE](https://reuse.software/): an SPDX header in source files, or an entry
in `REUSE.toml` for files that cannot carry one (data, figures, generated
files). Third-party files keep their own licence and copyright. `reuse lint`
must pass.

## Versions and releases

[Semantic versioning](https://semver.org/): `MAJOR.MINOR.PATCH`, where a
breaking change of the public API (or of the result format, for an
experiment) raises `MAJOR`.

To release:

1. On a `chore/release-X.Y.Z` branch, move the `[Unreleased]` section of
   `CHANGELOG.md` to `[X.Y.Z] - YYYY-MM-DD`, and set `version` and
   `date-released` in `CITATION.cff` and the version in the package metadata.
2. Merge it into `main` through a pull request.
3. Tag `main` as `vX.Y.Z` (annotated) and publish a GitHub release from the
   tag. If the project publishes packages, its workflow does it from the
   release.

A published version is never moved or deleted: a mistake is fixed with a new
version.
