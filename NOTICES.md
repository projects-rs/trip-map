<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Notices: what the app relies on

Everything the app uses that it did not write itself, with its license and the credit it requires (DESIGN.md sections 13.6 and 14.1). The same list is shown in the app under Settings → About, once Settings exists (build step 7).

| What | Used for | Version | License | Credit and notes |
| --- | --- | --- | --- | --- |
| [Leaflet](https://leafletjs.com) | Showing the map | As in `package.json` (1.9.4 on 2026-11-27) | BSD-2-Clause, published with the app in `licenses/leaflet.txt` | © 2010–2023 Volodymyr Agafonkin, © 2010–2011 CloudMade. Credited on the map. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) data | The street map | — | Open Database License (ODbL) | "© OpenStreetMap contributors", shown on the map with a link |
| OpenStreetMap tile server | Map images while online | — | [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/) | Light use only; no bulk or offline downloading |

## How libraries reach the app

Libraries are not stored in this repository. The build (`npm run build`) packs each one, from its official npm package at the exact version in `package.json` and `package-lock.json`, into the app's own file, and publishes its license in `licenses/` (DESIGN.md sections 13.7 and 13.9.6). `package.json` is the one place a version is written; Dependabot proposes updates as pull requests. Build tools that are not published with the app (the TypeScript compiler, esbuild, Leaflet's type descriptions, ESLint, Playwright, Ajv) are listed in `package.json` only.
