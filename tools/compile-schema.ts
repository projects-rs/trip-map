// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Part of build stage 5 (DESIGN.md section 13.9.5): turns the trip schema into plain JavaScript,
// src/format/trip-shape.cjs, which the trip checker imports and esbuild packs into the app.
// Ajv, the standard JSON Schema checker, does it here, on the laptop or on GitHub, so the phone
// gets only the finished checker, never Ajv's compiler, which builds code at run time
// (new Function) and is forbidden by the security policy (DESIGN.md sections 13.6 and 14.3).
// The written file is build output, rebuilt on every build and never committed (.gitignore).
//
// Run with: node tools/compile-schema.ts   (part of npm run build)

import { readFileSync, writeFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import standaloneCode from "ajv/dist/standalone/index.js";
import { FORMAT_VERSION } from "../src/format/trip.ts";

const SCHEMA_FILE = `schema/trip-${FORMAT_VERSION}.json`;
const OUTPUT_FILE = "src/format/trip-shape.cjs";

// allErrors: list every problem, not only the first. code.source: keep the code as text, to write it out.
// A CommonJS file (.cjs), because Ajv's written code loads its two small helpers with require().
const ajv = new Ajv2020({ allErrors: true, code: { source: true } });
const schema: unknown = JSON.parse(readFileSync(SCHEMA_FILE, "utf8"));
if (typeof schema !== "object" || schema === null) {
  throw new Error(`${SCHEMA_FILE} is not a JSON object`);
}
const checkShape = ajv.compile(schema);
const code = standaloneCode.default(ajv, checkShape);

writeFileSync(OUTPUT_FILE, `// Written by tools/compile-schema.ts from ${SCHEMA_FILE}: never edit.\n${code}\n`);
console.log(`${SCHEMA_FILE} → ${OUTPUT_FILE}`);
