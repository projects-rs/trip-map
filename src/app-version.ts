// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The app's own version, written into the app's code by the build: esbuild reads it from package.json, its one
// place (DESIGN.md section 11.3), and keeps only this field, nothing else of that file. The app uses it to know
// it was updated (DESIGN.md section 10.2): with no network needed, and nothing asked at start-up.

import { version } from "../package.json";

export const APP_VERSION: string = version;
