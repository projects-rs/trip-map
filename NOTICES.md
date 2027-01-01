<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Notices: what the app relies on

Everything the app uses that it did not write itself, with its license and the credit it requires (DESIGN.md sections 13.6 and 14.1). The same list is shown in the app under More → Settings and About → Notices (plan PR 38), written in `index.html`: a change here is made there too, and a phone test checks that every published license is linked.

| What | Used for | Version | License | Credit and notes |
| --- | --- | --- | --- | --- |
| [Leaflet](https://leafletjs.com) | Showing the map | As in `package.json` | BSD-2-Clause, published with the app in `licenses/leaflet.txt` | © 2010–2023 Volodymyr Agafonkin, © 2010–2011 CloudMade. Credited on the map. |
| [Ajv](https://ajv.js.org) | Checking trip files: the build compiles the trip schema with Ajv; the phone runs only that compiled checker and two small Ajv helpers (DESIGN.md section 13.7) | As in `package.json` | MIT, published with the app in `licenses/ajv.txt` | © 2015–2021 Evgeny Poberezkin |
| [fast-deep-equal](https://github.com/epoberezkin/fast-deep-equal) | Comparing values inside the compiled checker | As in `package-lock.json` | MIT, published with the app in `licenses/fast-deep-equal.txt` | © 2017 Evgeny Poberezkin |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) data | The street map | — | Open Database License (ODbL) | "© OpenStreetMap contributors", shown on the map with a link |
| [Material Design Icons](https://pictogrammers.com/library/mdi/) by Pictogrammers | The pins' icons (`icons/`, DESIGN.md section 5.4) | Icon set 1.0 | Apache-2.0 (the Pictogrammers Free License), published with the app in `licenses/icons.txt`, with the full Apache-2.0 text in `licenses/icons-apache-2.0.txt` | © Pictogrammers. Changed by Trip Map: published without their dark circle, to sit on the pin's colors; each changed file says so |
| OpenStreetMap tile server | Map images while online | — | [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/) | Light use only; no bulk or offline downloading |
| [FOSSGIS routing server](https://routing.openstreetmap.de/about.html) | Walking routes, and the walk line on site cards (DESIGN.md section 7; plan PR 22) | — | FOSSGIS usage terms; its routes are built from OpenStreetMap data (ODbL) | At most one request a second, no heavy use; credited in the navigation panel and the route strip, with a link to report a map error |

## Used by `trip-db`'s tools, not by the app

| What | Used for | License | Credit and notes |
| --- | --- | --- | --- |
| [UN M49](https://unstats.un.org/unsd/methodology/m49/overview/), "Standard country or area codes for statistical use", United Nations Statistics Division | `tools/countries.ts`: each country's English name and region, copied once; Taiwan and Kosovo added by hand | No license written for the list itself; the UN's data site (UNdata) lets its data be copied and shared with the source credited (the owner's decision to use it so) | Source: United Nations Statistics Division, M49. The MIT notice at the top of `tools/countries.ts` covers our code in it, not the UN's data |
| [Nominatim](https://nominatim.org), OpenStreetMap's search service | `tools/check-coordinates.ts`: finding each site's position | [Usage policy](https://operations.osmfoundation.org/policies/nominatim/); its data is OpenStreetMap's (ODbL) | One request a second, answers kept, the program named; a trip built from it credits "© OpenStreetMap contributors" |

## How libraries reach the app

Libraries are not stored in this repository. The build (`npm run build`) packs each one, from its official npm package at the exact version in `package.json` and `package-lock.json`, into the app's own file, and publishes its license in `licenses/` (DESIGN.md section 13.7; docs/CI.md section 3.6). `package.json` is the one place a version is written; Dependabot proposes updates as pull requests. Build tools that are not published with the app (the TypeScript compiler, esbuild, Leaflet's type descriptions, ESLint, Playwright, Ajv) are listed in `package.json` only.
