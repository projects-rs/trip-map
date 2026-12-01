// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Stage 1 of the site build (DESIGN.md section 13.9.1): deletes site/, so every
// build starts from nothing and no file of an earlier build (the compiled code of
// a deleted source file, a library file no longer listed) can stay and be
// published. It touches nothing else. Node's own rmSync works the same on
// Windows and Linux, unlike a shell command.
//
// Run with: node tools/clean-site.ts   (part of npm run build)

import { rmSync } from "node:fs";

const SITE = "site";

try {
  rmSync(SITE, { recursive: true, force: true });
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  throw new Error(`site/ could not be deleted (is a file in it open in another program?): ${reason}`);
}
console.log("site/ deleted: the build starts from nothing");
