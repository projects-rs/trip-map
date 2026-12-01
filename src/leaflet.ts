// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The one gateway to Leaflet (DESIGN.md section 13.7). The build (esbuild, stage 5)
// packs Leaflet, from its official npm package at the version in package-lock.json,
// into the app's own file, with its styles and images. Every other file imports it
// from here:
//
//   import { L, type Leaflet } from "./leaflet.ts";
//
// so where Leaflet comes from is visible in each file's imports, and the compiler
// refuses the global L anywhere else.

// Leaflet's own minified build, the same file a browser would load on its own;
// its types come from @types/leaflet (src/leaflet-module.d.ts).
import * as L from "leaflet/dist/leaflet.js";
import "leaflet/dist/leaflet.css";

/** Leaflet's types (L.Map, L.CircleMarker...), for type annotations: Leaflet.Map. */
export type * as Leaflet from "leaflet";

/** Leaflet: L.map(...), L.circle(...)... */
export { L };
