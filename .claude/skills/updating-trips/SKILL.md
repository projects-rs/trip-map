---
name: updating-trips
description: How an agent adds or changes a public trip in trip-db, with positions from OpenStreetMap and the same checks trip-db runs. Load before writing or changing any trip file for trip-db, and before opening a trip-db pull request.
---
<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->

# Updating trips in trip-db

Public trips live in `trip-db`, one file per trip, and change only through a pull request the owner approves (DESIGN.md section 12.1). `trip-db`'s check runs on every pull request and its publish job writes the registry after the merge, so the registry is never written by hand. This skill makes sure a pull request passes that check the first time.

## 1. Where the trip goes

- A public trip: `trips/<region>/<country>/<id>.json`. The region and country folder names come from `tools/countries.ts`, by the trip's `place.country` code, written as `folderName` writes them (`IL` → `trips/asia/israel/`). A country not in the table is added there in a `trip-map` pull request first.
- A test trip: `trips/test-trips/<id>.json`. A trip broken on purpose: `trips/test-trips/bad/<rule>-<words>.json`, broken by that rule only (`i7-missing-site.json`).
- The file's name is the trip's `id`, except for a bad trip.

## 2. Writing the trip

- **Every position comes from OpenStreetMap, never from memory** (DESIGN.md section 10.1): look each site up in Nominatim, at most one request a second, with a name that says which program asks and nothing about the person. Write it with 6 decimals.
- **Lasting places and changing places** (DESIGN.md section 10.1): a museum, landmark, church, monument, station, or park is found by its name and kind; its position may also come from Wikidata (CC0) when it has 6 decimals and lies within 50 m of the same place in OpenStreetMap; for a large place, take an entrance. A restaurant, bar, café, shop, or club is found only in OpenStreetMap, by name or street address (the address may come from the place's own website; the position never does).
- **Leave out a site whose exact place is not found**: a large area (a park, a beach) with no single point, a walkway, or a match of another kind (a memorial at the address instead of the café). List the sites left out for the owner.
- A public trip needs `copyright` and `license` (CC-BY-4.0, or ODbL-1.0 when built mostly from OpenStreetMap's data), and, when positions come from OpenStreetMap, "© OpenStreetMap contributors" in `credits`.
- Descriptions are written in your own words; never copy text from a website.

## 3. Check before pushing

Run from `trip-map`, after `npm ci` and `npm run build`, with `trip-db` beside it:

```sh
node tools/check-coordinates.ts ../trip-db/trips/<region>/<country>/<id>.json
node tools/trip-index.ts ../trip-db check trips/<region>/<country>/<id>.json
```

Fix every site `check-coordinates.ts` lists, or leave it out, and every problem `trip-index.ts` reports. Never commit a `registry.json`: the publish job writes it.

## 4. The pull request

One theme per pull request, as in `trip-map` (AGENTS.md). Its description lists the trips added or changed, the sites left out and why, and the sites to check on the ground.
