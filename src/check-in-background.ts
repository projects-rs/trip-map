// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Runs the trip checker in a background thread (a Web Worker) and stops it after 10 seconds
// (DESIGN.md section 10.2), so a broken or crafted file can never freeze the phone.

import type { CheckContext, CheckResult } from "./format/check-trip.ts";

/** How long the checker may work on one file, in milliseconds (DESIGN.md section 10.2). */
export const CHECK_TIME_LIMIT_MS = 10_000;

/** The worker's file, next to the app's own (site/js/), so the security policy allows it. */
const WORKER_FILE = new URL("./check-worker.js", import.meta.url);

/**
 * Says whether the worker's answer has a result's form. The worker is our own code, so this only
 * guards against a broken build; the trip in it was already checked there.
 */
function isCheckResult(value: unknown): value is CheckResult {
  // prettier-ignore
  if ((typeof value !== "object") || (value === null)) return false;
  const trip: unknown = Reflect.get(value, "trip");
  const problems: unknown = Reflect.get(value, "problems");
  // prettier-ignore
  return Array.isArray(problems) && ((trip === null) || (typeof trip === "object"));
}

/**
 * Sends the text to the worker and waits for its one answer.
 *
 * @returns  The result, or null when the worker fails or its answer has the wrong form.
 */
function askWorker(worker: Worker, text: string, context: CheckContext): Promise<CheckResult | null> {
  return new Promise((resolve) => {
    worker.onmessage = (event: MessageEvent<unknown>): void => {
      const answer = isCheckResult(event.data) ? event.data : null;
      resolve(answer);
    };
    worker.onerror = (): void => resolve(null);
    worker.postMessage({ text, context });
  });
}

/** Gives null after the given milliseconds: the time limit, raced against the worker's answer. */
function timeLimit(ms: number): Promise<null> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(null), ms);
  });
}

/**
 * Checks a trip's text in a background thread, one thread per file.
 *
 * @returns  The result, or null when the check failed or took longer than CHECK_TIME_LIMIT_MS.
 */
export async function checkInBackground(text: string, context: CheckContext): Promise<CheckResult | null> {
  const worker = new Worker(WORKER_FILE, { type: "module" });
  try {
    const answer = askWorker(worker, text, context);
    const tooLate = timeLimit(CHECK_TIME_LIMIT_MS);
    // Whichever comes first: the answer, or null when the time is up.
    return await Promise.race([answer, tooLate]);
  } finally {
    // On every path, the thread stops: nothing keeps running afterwards (battery).
    worker.terminate();
  }
}
