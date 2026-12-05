# tools

Generic tooling shared by every project generated from project-template.
**Managed by the template:** improve it there and run `copier update`;
project-specific scripts live next to what they produce (see
[layout](../docs/conventions/layout.md#rules)).

| Tool | What it does |
| :--- | :--- |
| `validate_repo.py` | Repository checks run in CI and by pre-commit: LFS, naming, Markdown links, tests present, release metadata |
