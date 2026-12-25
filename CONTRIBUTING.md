# Contributing to ORACLE

Thank you for your interest in contributing to ORACLE — France Precipitation Radar Console.

## Prerequisites

- **Node.js** `>= 20` (see `.nvmrc`)
- **npm** (bundled with Node.js)
- **GNU Make** (`make`)

## Local Setup

```bash
git clone https://github.com/maatthieu/oracle.git
cd oracle
./install.sh
# or: make install
```

Start both backend (`127.0.0.1:3001`) and frontend (`127.0.0.1:5173`) in development mode:

```bash
make dev
```

## Verification

Before opening a pull request, run the full verification suite across all components:

```bash
make check
```

This runs `typecheck`, `test`, and `build` in both `backend/` and `frontend/`. You can also validate shell scripts with:

```bash
bash -n install.sh backend/install.sh frontend/install.sh
```

## Project Conventions

Please follow these repository guidelines in every contribution:

1. **English codebase & documentation**: Source code, comments, commit messages, PR descriptions, issues, and documentation must be written in English.
2. **Bilingual user interface (EN / FR)**: Every user-facing string must be added to both English and French dictionaries in [`frontend/src/i18n/translations.ts`](frontend/src/i18n/translations.ts).
3. **Evangelion UI design system**: UI elements should build upon the components adapted from [Evangelion UI (`ff.bio/ui/evangelion`)](https://www.ff.bio/ui/evangelion) in `frontend/src/components/evangelion/`.
4. **Strict icon vs. text separation**: Use icon-only controls (with localized tooltips) for simple, obvious actions and text-only labels for modes, toggles, and headers. Do not combine icons and text on the same control.
5. **No superfluous Japanese characters**: Keep the rendered UI clean of decorative Japanese characters.
6. **Component script parity**: Every component (root, `backend/`, and `frontend/`) maintains its own `install.sh` and `Makefile` with matching common targets (`help`, `install`, `dev`, `build`, `typecheck`, `test`, `check`, `start`, `clean`).
7. **Documentation updates**: Every code change must update the relevant documentation (`README.md`, `backend/README.md`, `frontend/README.md`, and `CHANGELOG.md` as appropriate).

## Pull Request Workflow

1. Fork the repository or create a feature branch from `main`.
2. Keep changes focused and well-tested; add unit tests for new logic in `backend/src/*.test.ts` or `frontend/src/**/*.test.ts`.
3. Verify `make check` passes with zero errors.
4. Update documentation and `CHANGELOG.md` under `[Unreleased]`.
5. Open a pull request using the repository PR template and wait for CI checks to pass.

## Code of Conduct

Participation in this project is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).
