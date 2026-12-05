# Layout

```
<project>/
├── README.md          what it is and how to start
├── CHANGELOG.md       notable changes, per release
├── AGENTS.md          rules for changing this repository (CLAUDE.md points here)
├── CITATION.cff       how to cite it
├── LICENSE
├── repo.toml          project facts the tools read: package, test folders, exceptions
├── REUSE.toml         licence and copyright of files without a header (when licensed)
├── .pre-commit-config.yaml  formatters, linters and repository checks
├── docs/
│   ├── status.md         where the work stands and what comes next
│   ├── decisions/        design decisions, one file each (DD-NNN)
│   ├── system/           architecture, interfaces, design notes and their diagrams
│   ├── media/            figures and images used by the documentation
│   ├── reference/        third-party material consulted (keeps its licence)
│   ├── publications.md   papers about the project, linked to their repositories
│   └── conventions/      this standard (managed by the template)
├── <code>             the code, in the layout its tools expect: src/, python/,
│                      include/, cmake/, pyproject.toml, CMakeLists.txt
├── tests/             tests, run in CI
├── 3rdparty/          third-party code as Git submodules, pinned
├── patches/           patches applied to 3rdparty/ by the build
├── tools/             generic tooling (managed by the template)
└── archive/           earlier versions and inherited designs, read-only
```

Areas the project does not have are simply absent. A folder is created when
its first file arrives, never empty "for later".

## Rules

- **Generic or specific scripts.** `tools/` holds the tooling every project
  shares; it comes from the template and `copier update` replaces it.
  Scripts of this project live in `scripts/` or inside the package.
- **The code keeps its native layout.** The template does not move code; it
  only asks for tests, documentation in `docs/` and the common files at the
  root ([software workflow](software-workflow.md)).
- **Third-party code** goes in `3rdparty/` as a submodule; third-party
  material that was consulted goes in `docs/reference/`, and material this
  project was built on in `archive/`. It keeps its licence and a README says
  where it came from.
- **`docs/status.md`** is the single place for "where did we leave it":
  update it when a milestone closes and before stopping work.
- **Decisions** that someone could later ask "why?" about go in
  `docs/decisions/` ([format](../decisions/README.md)).
- **Papers** are not written here: each has its own repository, and
  `docs/publications.md` lists them with their DOI.
