<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Trip Map icon set

The icons used on the map's pins and in the legends (DESIGN.md section 5.4). The app loads them from this folder, and the design document shows the same files.

Each icon is a 44 × 44 SVG: a dark circle with a white symbol. `icons.json` lists every icon with its ID, name, the icon set version it was added in (`since`), and an example; its `iconSetVersion` is the version of the whole set (DESIGN.md section 11.4).

## Credit and license

The symbols are drawn from [Material Design Icons](https://pictogrammers.com/library/mdi/) by Pictogrammers, used under the Apache License 2.0. The license text is in [LICENSE](LICENSE), and the full Apache License 2.0 it refers to in [LICENSE-Apache-2.0.txt](LICENSE-Apache-2.0.txt), copied unchanged from the TypeScript package's license file. The app publishes each icon without its dark circle, so the symbol sits on the pin's colors; that change is Trip Map's, and each published file says so (DESIGN.md section 13.9.6). This folder is the only part of the repository not covered by the repository's MIT license.
