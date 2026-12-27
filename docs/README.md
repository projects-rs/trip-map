<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Trip Map documentation

| File | What it is |
| --- | --- |
| [DESIGN.md](DESIGN.md) | The app's design: goals, screens, trip format, sharing, security, privacy, and the build plan. The source of truth for what the app does. |
| [GUI.md](GUI.md) | The screens and flows: every screen, what opens and closes it, and the rules that keep them coherent. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the code is organized: its files and modules, and how they work together. |
| [CI.md](CI.md) | CI/CD: the workflow files, which checks and tests run at each stage, how to run and debug them, and how a merge is published. |
| [design-history.md](design-history.md) | When each design decision was made or changed. |

The icons the design shows (section 5.4) live in the app's own [icons/](../icons/) folder, so the app and this document use the same files.

Changes to the design are made the same way as changes to the code: by pull request, merged by the owner or a member listed in `.github/CODEOWNERS` (DESIGN.md section 12.2).
