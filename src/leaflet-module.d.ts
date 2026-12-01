// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tells the compiler about the two Leaflet files src/leaflet.ts imports: the minified
// code is the same Leaflet that @types/leaflet describes, and the styles are a file
// the build packs (esbuild) with nothing to import from it. Types only: nothing here runs.
declare module "leaflet/dist/leaflet.js" {
  export * from "leaflet";
}
declare module "leaflet/dist/leaflet.css";
