const THAI_CHAR = /[฀-๿]/;

export function isThaiText(text: string | null | undefined): boolean {
  if (!text) return false;
  return THAI_CHAR.test(text);
}

/** Zero-width spaces/joiners, LRM/RLM, bidi embeddings/isolates, word joiner, BOM. */
const INVISIBLE_CHARS = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/**
 * Cleans a person's name for PRIMO (Rehearsal 1 feedback 6/6):
 * - drops invisible characters (e.g. a trailing zero-width space in "Atiporn")
 * - turns curly apostrophes into plain ones (D’Souza → D'Souza)
 * - for non-Thai names, NFKC-folds decorative Unicode letters back to plain ones
 *   ("𝘕𝘢𝘵𝘵𝘢𝘱𝘰𝘯𝘨" → "Nattapong"). Members whose name has such
 *   letters go to needs_review anyway (see findNonEnThChars);
 *   for everyone else this only tidies odd spaces and punctuation.
 * Thai names skip NFKC: it would split SARA AM (ำ) into two characters.
 */
export function cleanName(raw: string | null | undefined): string {
  if (!raw) return "";
  const visible = raw.replace(INVISIBLE_CHARS, "").replace(/[‘’]/g, "'");
  return (isThaiText(visible) ? visible : visible.normalize("NFKC")).trim();
}

/** Any letter, mark, number, punctuation, emoji/symbol or private-use glyph that is neither plain ASCII, accented Latin (À-ɏ, Ḁ-ỿ) nor Thai. */
const NON_EN_TH_CHAR = /(?![\x00-\x7F\u00C0-\u024F\u1E00-\u1EFF‘’]|\p{Script=Thai})[\p{L}\p{M}\p{N}\p{P}\p{So}\p{Co}]/gu;

/**
 * PRIMO only accepts English (A-Z) and Thai characters in names. Returns the
 * distinct characters that are neither: other scripts (王, И, ع), styled letters
 * ("𝘕𝘢𝘵"), emoji and foreign punctuation (،). Accented Latin (José) is let through
 * unchanged for now, to see whether PRIMO takes it (KMKM decision). Spaces, digits and
 * ASCII punctuation are allowed, and so are curly apostrophes (cleanName straightens them).
 * Takes the raw CRM value: cleanName folds styled letters to plain ones, hiding them.
 */
export function findNonEnThChars(...rawNames: (string | null | undefined)[]): string[] {
  return [...new Set(rawNames.join(" ").normalize("NFC").match(NON_EN_TH_CHAR) ?? [])];
}

/**
 * True for a name that is nothing but question marks ("?", "??"): the original
 * characters were lost before reaching the CRM. A stray "?" inside a real name is fine.
 */
export function isLostName(rawName: string | null | undefined): boolean {
  return /^\s*\?[?\s]*$/.test(rawName ?? "");
}

/**
 * Normalizes a CRM phone number to digits-only, leading zero restored.
 * Handles Float-sourced values (e.g. "812345678.0" or "812345678") that lost their
 * leading zero, as well as already-clean text values. Empty/invalid input returns "".
 */
export function formatPhoneNo(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  const str = String(raw).trim();
  if (!str) return "";

  const numericMatch = str.match(/^(\d+)(\.\d+)?$/);
  if (numericMatch) {
    const digits = numericMatch[1];
    return digits.length === 9 ? `0${digits}` : digits;
  }

  // Non-numeric formatting noise (spaces, dashes, etc.) — keep digits only
  return str.replace(/\D/g, "");
}

/** Converts 'YYYY-MM-DD HH:MM:SS' (or date-only) to PRIMO's 'DD/MM/YYYY HH:MM'. Empty/invalid input returns "". */
export function formatPrimoDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T]?(\d{2}:\d{2})?/);
  if (!match) return "";
  const [, year, month, day, time] = match;
  return `${day}/${month}/${year} ${time ?? "00:00"}`;
}

/**
 * PRIMO DateTime format 'YYYY-MM-DD HH:MM:SS' for a date-only value, with a fixed
 * time of day (PRIMO feedback, Rehearsal 1: birth_date → 07:00:00, tier_entry_date → 00:00:00).
 * Any time part in the input is dropped. Empty/invalid input returns "".
 */
export function formatPrimoDateTime(raw: string | null | undefined, time: string): string {
  if (!raw) return "";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  const [, year, month, day] = match;
  return `${year}-${month}-${day} ${time}`;
}

/** Today's date in Thailand (ICT, +7) as 'YYYY-MM-DD'. */
export function todayIct(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function buildDisplayName(
  lineDisplayName: string | null | undefined,
  firstName: string | null | undefined,
  lastName: string | null | undefined
): string {
  if (lineDisplayName && lineDisplayName.trim()) return lineDisplayName.trim();
  return `${firstName ?? ""} ${lastName ?? ""}`.trim();
}

export type GenderId = 1 | 2 | 3;

export function lookupGender(gender: string | null | undefined): {
  genderId: GenderId;
  genderDescription: string;
} {
  switch ((gender ?? "").trim().toLowerCase()) {
    case "male":
      return { genderId: 1, genderDescription: "Male" };
    case "female":
      return { genderId: 2, genderDescription: "Female" };
    default:
      return { genderId: 3, genderDescription: "Not specified" };
  }
}
