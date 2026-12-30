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

This skill is for a maintainer: the owner, or an advanced user the owner invited to `trip-db`, who knows GitHub and works with an AI agent (DESIGN.md glossary and section 12.1). It is not for ordinary app users, and it is not how users will make trips with AI inside the app: that is still to be designed (plan PR 9, the trip guide, in release C).

The maintainer usually gives the agent a trip file, or asks it to write one. The agent then checks the trip's place (part 1), places the file (part 2), checks every position (part 3), runs the two tools (part 4), and opens the pull request (part 5), in that order.

## 1. Check the trip's place

Before the file is placed, make sure the trip says where it really is. Use OpenStreetMap's search service, Nominatim, as in part 3: at most one request a second, with a name that says which program asks and nothing about the person.

- **One country.** A trip has one country, `place.country`: a journey across several countries becomes one trip per country. A territory with its own code in `tools/countries.ts` (`PR`, `HK`, `GL`) uses that code, not its country's. A country not in the table is added there in a `trip-map` pull request first.
- **The city is in that country.** Search for `place.city` within the trip's country (`countrycodes`). When the trip has no city, ask Nominatim's reverse lookup which country one site's position is in (its `country_code`). If the answer is another country, fix the trip's country, never the folder.
- **A disputed place:** for East Jerusalem and the West Bank, Northern Cyprus, Crimea, or Western Sahara, stop and ask the owner which country code to use.
- **The time zone belongs to the country.** `place.timezone` must be one of the country's time zones in IANA's time-zone database (its country table, `zone.tab`); when the country has only one, use it. A time zone never decides the country or the region: `Europe/Istanbul` is in Türkiye, which the UN puts in Asia.
- **Sites near the city.** List for the owner every site more than about 50 km from the city, as a note: a day trip is fine, and such a site is not left out for that alone.

## 2. Where the trip goes

- A public trip: `trips/<region>/<country>/<id>.json`. The region and country folder names come from `tools/countries.ts`, by the trip's `place.country` code, written as `folderName` writes them (`IL` → `trips/asia/israel/`). Never type them by hand: read them from the table. Create the folders when they do not exist yet, then move the file there, only after part 1 is done.
- A test trip: `trips/test-trips/<id>.json`. A trip broken on purpose never goes into `trip-db`: it belongs in the checker's unit tests (`tests/check-trip.node.spec.ts` in `trip-map`).
- The file's name is the trip's `id`. When they differ, rename the file to the `id`, or fix the `id` (lowercase letters and digits joined by single hyphens) and rename the file to it.
- A new trip gets a new random `uid`, never one copied from another trip: `node -e "console.log(crypto.randomUUID())"`. The check in part 4 confirms that no other trip in `trip-db` has it. A changed trip keeps its `uid` and raises its `revision` by one (DESIGN.md section 12.1).

## 3. Writing the trip

- **Every position comes from OpenStreetMap, never from memory** (DESIGN.md section 10.1): look each site up in Nominatim, at most one request a second, with a name that says which program asks and nothing about the person. Write it with at least 5 decimals (about 1 m); more are fine. Give a site its street address when it has one: `check-coordinates.ts` searches the address when the name is not found, and accepts only the exact building.
- **Lasting places and changing places** (DESIGN.md section 10.1): a museum, landmark, church, monument, station, or park is found by its name and kind; its position may also come from Wikidata (CC0) when it has at least 5 decimals and lies within 50 m of the same place in OpenStreetMap; for a large place, take an entrance. A restaurant, bar, café, shop, or club is found only in OpenStreetMap, by name or street address (the address may come from the place's own website; the position never does). Overture Maps and Foursquare are not used yet: the owner allows them once their licenses are checked (DESIGN.md section 15, question 14).
- **Leave out a site whose exact place is not found**: a large area (a park, a beach) with no single point, a walkway, or a match of another kind (a memorial at the address instead of the café). List the sites left out for the owner.
- A public trip needs `copyright` and `license` (CC-BY-4.0, or ODbL-1.0 when built mostly from OpenStreetMap's data), and, when positions come from OpenStreetMap, "© OpenStreetMap contributors" in `credits`.
- Descriptions are written in your own words; never copy text from a website.
- Never copy a rating, a star number, or a review from Google Maps, Tripadvisor, or any review site, even with credit. A description may say what visitors think in your own words ("very popular with locals") only when you checked it now, not from memory (DESIGN.md sections 8.6 and 14.1).
- Write the trip's text in English: public trips are in English only, for now (DESIGN.md section 12.1).

## 4. Check before pushing

Run from `trip-map`, after `npm ci` and `npm run build`, with `trip-db` beside it:

```sh
node tools/check-coordinates.ts ../trip-db/trips/<region>/<country>/<id>.json
node tools/trip-db-tools.ts ../trip-db check -
```

On a laptop, `check -` checks every trip of your `trip-db` copy, so update it from `main` first: a new trip's `uid` is then compared with every other trip's. On a pull request, `trip-db`'s check reads only the trips it adds or changes, and compares them with the registry published on `trip-db`'s website. Fix every site `check-coordinates.ts` lists, or leave it out, and every problem `trip-db-tools.ts` reports. Never commit a `registry.json`: the publish job writes it.

## 5. The pull request

One theme per pull request, as in `trip-map` (AGENTS.md). Its description lists the trips added or changed, the sites left out and why, the sites far from the city (part 1), and the sites to check on the ground.
