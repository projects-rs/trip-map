// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker's privacy rules, P1 to P7 of DESIGN.md section 10.2: private information in a trip
// that others will see, a group trip or a public one, never the user's own trip. They read every text
// of the file, also in fields the format does not know. Free text can never be checked perfectly: the
// rules catch the common mistakes, and the person reading the trip before it is sent catches the rest.

import type { Problem } from "./check-trip.ts";
import { allTexts, type FoundText } from "./check-safety.ts";
import { ownerOf, quote } from "./shape-messages.ts";

/**
 * What the user typed before sharing or sending a trip (DESIGN.md section 14.2), used for rules P1, P2,
 * and P6 only, and never kept. Each part is optional: a rule whose part is missing is skipped.
 */
export type PrivateDetails = {
  /** The user's own phone number, in any form, such as "+1 202-555-0143". */
  phone?: string;
  /** The user's own e-mail address. */
  email?: string;
  /** The private names list: names typed in the app, kept on this phone only (rule P6). */
  names?: string[];
};

/** The contexts the privacy rules run in: never "own", whose trip stays on the phone. */
export type SharedContext = "group" | "public";

/** P1: a number written locally is compared by its last 9 digits, so a leading 0 does not matter. */
const PHONE_DIGITS = 9;

/** P1: a typed phone number with fewer digits is not a phone number, so P1 is skipped. */
const MIN_PHONE_DIGITS = 7;

/** P2: a name before the "@" shorter than this ("info") is too common to look for alone. */
const MIN_EMAIL_NAME = 4;

/** P6: a name in the names list shorter than this is too common to look for. */
const MIN_NAME = 2;

/** P5: a part of a link's path this long, with letters and digits, is probably a personal code. */
const LONG_RANDOM_PART = 20;

/** P1: a run of digits that may be a phone number, with spaces, dashes, dots, or brackets inside. */
const PHONE_LIKE = /\+?\d[\d\s().-]{5,}\d/g;

/** P2: the longest parts of an e-mail address, by the e-mail standard (RFC 5321): the name, then the domain. */
const MAX_EMAIL_NAME = 64;
const MAX_EMAIL_DOMAIN = 253;

/** P2: one character of an e-mail address's name (before the "@"), and of its domain (after it). */
const EMAIL_NAME_CHARACTER = /[A-Za-z0-9._%+-]/;
const EMAIL_DOMAIN_CHARACTER = /[A-Za-z0-9.-]/;

/** P2: a whole text that is one e-mail address. */
const ONE_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** P3: 13 to 19 digits, maybe in groups split by spaces or dashes, as a card number is written. */
const CARD_LIKE = /\d(?:[ -]?\d){12,18}/g;

/** P3: an IBAN: a country code, two check digits, then 11 to 30 letters and digits, maybe in groups. */
const IBAN_LIKE = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/g;

/** P3: a number of 5 to 12 digits after the word "passport" or "ID". */
const ID_NUMBER = /(?:\b[Pp]assport\b|\bPASSPORT\b|\bID\b)\D{0,15}\d{5,12}/;

/**
 * P4: "code", "PIN", "password", or "wifi" (also in Hebrew), then a value: after ":" or "=", or with a digit;
 * but not "postal code" or "zip code", which belong to an address.
 */
const CODE_WORD =
  /(?<![\p{L}\p{N}])(?<!(?:postal|zip)\s*)(?:code|pin|password|passcode|wi-?fi|קוד|סיסמה|סיסמא)(?!\p{L})(?:\s*[:=#]\s*\S|\s+(?:\S+\s+)?\S*\d)/iu;

/** P5: a link, from "http" to the first space. */
const LINK = /https?:\/\/[^\s"<>]+/gi;

/** P5: a link's setting that usually carries a personal code, such as ?token= or &booking=. */
const TOKEN_SETTING = /[?&#](?:token|booking|ref|reservation|confirmation|auth|key|session)[a-z_]*=/i;

/** P6: two capitalized words after "ask for", "contact", "host", or "call", such as "ask for Daniel Cohen". */
const NAME_AFTER_WORD = /\b(?:[Aa]sk for|[Cc]ontact|[Hh]ost|[Cc]all)\s+(\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+)/u;

/** P7: English month names, full or short. */
const MONTH =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

/** P7: English weekday names, full or short. */
const WEEKDAY = "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";

/**
 * P7: a month or weekday next to a number ("Fri 11", "11 Dec"), or a date in numbers ("11/12", "2026-12-11"),
 * but not "24/7", which says a place never closes, and not a weekday or month before a time ("Mon 9:00"),
 * which gives opening hours.
 */
const TRAVEL_DATE = new RegExp(
  `\\b(?:(?:${WEEKDAY}|${MONTH})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?![:.]\\d)|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH})\\b|(?!24/7)\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b|\\d{4}-\\d{2}-\\d{2}\\b|\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}\\b)`,
  "i",
);

/** P7: fields whose dates belong to the place or to the file, not to the trip: hours, closed days, edits. */
const NOT_TRAVEL_DATES = /^\/(?:created|changed)$|^\/sites\/\d+\/(?:changed|hours)(?:\/|$)/;

/** The user's phone, ready to compare: all its digits, its last 9, and whether it was typed with a country code. */
type MyPhone = { digits: string; last: string; hasCountryCode: boolean };

/** The user's e-mail address, ready to compare: in lower case, its name before the "@", and that name's pattern. */
type MyEmail = { address: string; name: string; namePattern: RegExp | null };

/** A name from the private names list, with its pattern, made once (rule P6). */
type MyName = { name: string; pattern: RegExp };

/** The user's details, ready to compare; a part too short or malformed to be real is left out (null). */
type MyDetails = { phone: MyPhone | null; email: MyEmail | null; names: MyName[] };

/** The digits of a text only, such as "+1 202-555" → "1202555". */
function digitsOf(text: string): string {
  return text.replace(/\D/g, "");
}

/**
 * A phone number's digits, and whether it starts with a country code: "+", or "00", which is left out,
 * so "+972 54…" and "00972 54…" give the same digits.
 */
function phoneParts(written: string): { digits: string; hasCountryCode: boolean } {
  const trimmed = written.trim();
  const digits = digitsOf(trimmed);
  if (trimmed.startsWith("+")) return { digits, hasCountryCode: true };
  if (digits.startsWith("00")) return { digits: digits.slice(2), hasCountryCode: true };
  return { digits, hasCountryCode: false };
}

/**
 * P1: whether a number is one digit away from the phone: one digit different (the same length), or one
 * digit missing (one shorter). It reads both once, side by side, and stops at the second difference.
 */
function oneDigitApart(number: string, phone: string): boolean {
  const isOneShorter = number.length === phone.length - 1;
  // prettier-ignore
  if ((number.length !== phone.length) && !isOneShorter) return false;
  let next = 0; // the place in the number to compare with the phone's next digit
  let differences = 0;
  for (const digit of phone) {
    if (number[next] === digit) {
      next++;
      continue;
    }
    differences++;
    if (differences > 1) return false;
    if (!isOneShorter) next++; // a different digit: both move on; a missing one: only the phone moves on
  }
  return differences === 1;
}

/**
 * P1: one number of a text against the user's phone. Two numbers that both start with a country code are
 * compared whole, so +971 54… is not +972 54…; otherwise by the phone's last 9 digits, since a number
 * written locally has no country code to compare (DESIGN.md section 10.2).
 * @param lookForNear  false once a "near" number was found, since only "same" can still change the answer.
 */
function compareNumber(written: string, phone: MyPhone, lookForNear: boolean): "same" | "near" | null {
  const number = phoneParts(written);
  const isWhole = number.hasCountryCode && phone.hasCountryCode;
  const mine = isWhole ? phone.digits : phone.last;
  const tail = isWhole ? number.digits : number.digits.slice(-mine.length);
  if (tail === mine) return "same";
  if (!lookForNear) return null;
  const shorterTail = number.digits.slice(-(mine.length - 1)); // a local number with one digit lost inside
  const isNear = oneDigitApart(tail, mine) || (!isWhole && oneDigitApart(shorterTail, mine));
  return isNear ? "near" : null;
}

/**
 * P1: compares every number in a text with the user's phone.
 * @returns  "same", "near" (one digit different or missing), or null.
 */
function phoneMatch(text: string, phone: MyPhone): "same" | "near" | null {
  let found: "same" | "near" | null = null;
  for (const match of text.matchAll(PHONE_LIKE)) {
    const result = compareNumber(match[0], phone, found === null);
    if (result === "same") return "same";
    if (result === "near") found = "near";
  }
  return found;
}

/**
 * A pattern that finds a word on its own, not inside a longer word or address, capitals ignored.
 * Made once per word, before the texts are read, since a trip can have thousands of texts.
 */
function wordPattern(word: string): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // a dot or a bracket in a name is itself
  return new RegExp(`(?<![\\p{L}\\p{N}._%+-])${escaped}(?![\\p{L}\\p{N}])`, "iu");
}

/** Where the run of `allowed` characters next to `start` ends, walking one way (`step` 1 or -1), at most `limit`. */
function stretch(text: string, start: number, step: number, allowed: RegExp, limit: number): number {
  let index = start;
  let count = 0;
  // prettier-ignore
  while ((count < limit) && allowed.test(text.charAt(index + step))) {
    index += step;
    count++;
  }
  return index;
}

/**
 * P2: every e-mail address in a text. It starts from each "@" and reads at most an address's length
 * around it, so a long text is read about once: one regular expression over the whole text could take
 * seconds on a long text with no "@", since it would try every place as an address's start.
 */
function emailsIn(text: string): string[] {
  const found: string[] = [];
  let at = text.indexOf("@");
  while (at !== -1) {
    const first = stretch(text, at, -1, EMAIL_NAME_CHARACTER, MAX_EMAIL_NAME);
    const last = stretch(text, at, 1, EMAIL_DOMAIN_CHARACTER, MAX_EMAIL_DOMAIN);
    const candidate = text.slice(first, last + 1).replace(/\.+$/, ""); // a full stop after the address
    if (ONE_EMAIL.test(candidate)) found.push(candidate);
    at = text.indexOf("@", at + 1);
  }
  return found;
}

/**
 * P2: compares every e-mail address in a text with the user's, capitals ignored.
 * @returns  "same"; "near", the same name with another domain or the name alone; or null.
 */
function emailMatch(text: string, email: MyEmail): "same" | "near" | null {
  let found: "same" | "near" | null = null;
  for (const candidate of emailsIn(text)) {
    const address = candidate.toLowerCase();
    if (address === email.address) return "same";
    if (address.split("@")[0] === email.name) found = "near";
  }
  // prettier-ignore
  const isNameAlone = (email.namePattern !== null) && email.namePattern.test(text);
  return found ?? (isNameAlone ? "near" : null);
}

/** Whether a number passes the card check digit (the Luhn check), as every card number does. */
function passesCardCheck(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const fromRight = digits.length - 1 - i;
    let digit = Number(digits[i]);
    if (fromRight % 2 === 1) digit *= 2;
    sum += digit > 9 ? digit - 9 : digit;
  }
  return sum % 10 === 0;
}

/** Whether an IBAN passes its check digits: moved and read as a number, it leaves 1 after dividing by 97. */
function passesIbanCheck(iban: string): boolean {
  const compact = iban.replace(/ /g, "");
  const moved = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (const character of moved) {
    const value = parseInt(character, 36); // a digit is itself; A is 10, B is 11, up to Z, 35
    remainder = Number(`${remainder}${value}`) % 97; // one step at a time, since the whole is too large
  }
  return remainder === 1;
}

/** P3: what kind of number a text holds, or null: card, bank account, or passport or ID number. */
function sensitiveNumber(text: string): string | null {
  for (const match of text.matchAll(CARD_LIKE)) {
    if (passesCardCheck(digitsOf(match[0]))) return "a card number";
  }
  for (const match of text.matchAll(IBAN_LIKE)) {
    if (passesIbanCheck(match[0])) return "a bank account number (IBAN)";
  }
  return ID_NUMBER.test(text) ? "a passport or ID number" : null;
}

/** P5: a link in a text that may open something personal: a code in its settings, or a long random part. */
function personalLink(text: string): string | null {
  for (const match of text.matchAll(LINK)) {
    const link = match[0];
    if (TOKEN_SETTING.test(link)) return link;
    const path = link.replace(/^https?:\/\/[^/]*/i, "").split(/[?#]/)[0] ?? "";
    for (const part of path.split("/")) {
      const hasBoth = /\d/.test(part) && /[A-Za-z]/.test(part);
      // prettier-ignore
      if ((part.length >= LONG_RANDOM_PART) && hasBoth) return link;
    }
  }
  return null;
}

/** P6: the private name a text holds, from the names list or after a word such as "ask for"; or null. */
function privateName(text: string, names: MyName[]): string | null {
  for (const { name, pattern } of names) {
    if (pattern.test(text)) return name;
  }
  const match = NAME_AFTER_WORD.exec(text);
  return match === null ? null : (match[1] ?? null);
}

/** A field name in words, so "doorCode": "4321" is read as "door Code 4321" by rule P4. */
function fieldWords(path: string): string {
  const last = path.split("/").pop() ?? "";
  return /^\d+$/.test(last) ? "" : last.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/** The e-mail address the user typed, in lower case with its name's pattern; null if it is not an address. */
function prepareEmail(typed: string): MyEmail | null {
  const address = typed.trim().toLowerCase();
  // prettier-ignore
  const isAddress = (address.length <= MAX_EMAIL_NAME + 1 + MAX_EMAIL_DOMAIN) && ONE_EMAIL.test(address);
  if (!isAddress) return null;
  const name = address.split("@")[0] ?? "";
  const namePattern = name.length >= MIN_EMAIL_NAME ? wordPattern(name) : null;
  return { address, name, namePattern };
}

/** Prepares what the user typed once, before the texts are read: digits, lower case, and patterns. */
function prepare(details: PrivateDetails): MyDetails {
  const typedPhone = phoneParts(details.phone ?? "");
  const hasPhone = typedPhone.digits.length >= MIN_PHONE_DIGITS;
  const phone = hasPhone ? { ...typedPhone, last: typedPhone.digits.slice(-PHONE_DIGITS) } : null;
  const email = prepareEmail(details.email ?? "");
  const names: MyName[] = [];
  for (const typed of details.names ?? []) {
    const trimmed = typed.trim();
    if (trimmed.length >= MIN_NAME) names.push({ name: trimmed, pattern: wordPattern(trimmed) });
  }
  return { phone, email, names };
}

/** Rules P1 and P2, the user's own phone and e-mail, on one text. */
function checkOwnDetails(found: FoundText, owner: string, mine: MyDetails, problems: Problem[]): void {
  const where = found.path;
  const phone = mine.phone === null ? null : phoneMatch(found.text, mine.phone);
  if (phone === "same") {
    problems.push({ rule: "P1", level: "error", where, message: `${owner} holds your phone number. Remove it.` });
  }
  if (phone === "near") {
    const message = `${owner} has a number very close to your phone number. If it is yours, remove it.`;
    problems.push({ rule: "P1", level: "ask", where, message });
  }
  const email = mine.email === null ? null : emailMatch(found.text, mine.email);
  if (email === "same") {
    problems.push({ rule: "P2", level: "error", where, message: `${owner} holds your e-mail address. Remove it.` });
  }
  if (email === "near") {
    const message = `${owner} may hold your e-mail address, or its name. If it is yours, remove it.`;
    problems.push({ rule: "P2", level: "ask", where, message });
  }
}

/** Rules P3, P4, and P5 on one text: numbers, codes, and personal links. */
function checkSecrets(found: FoundText, owner: string, problems: Problem[]): void {
  const where = found.path;
  const number = sensitiveNumber(found.text);
  if (number !== null) {
    problems.push({ rule: "P3", level: "error", where, message: `${owner} has what looks like ${number}. Remove it.` });
  }
  if (CODE_WORD.test(`${fieldWords(where)} ${found.text}`)) {
    const message = `${owner} may hold a private code, such as a door code or a Wi-Fi password. Remove it, or keep it?`;
    problems.push({ rule: "P4", level: "ask", where, message });
  }
  const link = personalLink(found.text);
  if (link !== null) {
    const message = `${owner}: the link "${quote(link)}" may open your personal booking. Remove it, or keep it?`;
    problems.push({ rule: "P5", level: "ask", where, message });
  }
}

/** Rules P6 (public trips only) and P7 on one text: private names, and dates of travel. */
function checkPeopleAndDates(
  found: FoundText,
  owner: string,
  context: SharedContext,
  mine: MyDetails,
  problems: Problem[],
): void {
  const where = found.path;
  const name = context === "public" ? privateName(found.text, mine.names) : null;
  if (name !== null) {
    const message = `${owner} may name a private person, "${quote(name)}". Remove the name, or keep it?`;
    problems.push({ rule: "P6", level: "ask", where, message });
  }
  const date = NOT_TRAVEL_DATES.test(where) ? null : TRAVEL_DATE.exec(found.text);
  if (date !== null) {
    const message = `${owner}: "${quote(date[0])}" may tell others when you travel. Use "Day 1", or remove the date?`;
    problems.push({ rule: "P7", level: "ask", where, message });
  }
}

/**
 * Applies the privacy rules, P1 to P7 (DESIGN.md section 10.2), to every text of a trip that others will
 * see. Called only for a group or public trip: the user's own trip stays on the phone.
 *
 * @param data  The parsed trip, already past the schema check.
 * @param context  "group" or "public": rule P6, private names, runs on a public trip only.
 * @param details  What the user typed before sharing or sending, for P1, P2, and P6; never kept.
 * @param problems  The list the problems found are added to.
 */
export function checkPrivacy(
  data: unknown,
  context: SharedContext,
  details: PrivateDetails,
  problems: Problem[],
): void {
  const mine = prepare(details);
  const { texts } = allTexts(data);
  for (const found of texts) {
    if (found.isKey) continue; // a field's name is read with its value (rule P4), not alone
    const owner = ownerOf(found.path, data);
    checkOwnDetails(found, owner, mine, problems);
    checkSecrets(found, owner, problems);
    checkPeopleAndDates(found, owner, context, mine, problems);
  }
}
