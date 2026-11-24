/**
 * Invisible Unicode format characters (category Cf: bidi embeddings/marks such as U+202A, U+202C, U+200F, zero-width
 * characters, BOM) are easily copied along with an address from right-to-left text. Same rule as the backend.
 */
const FORMAT_CHARACTERS = /\p{Cf}/gu;

/** Email input normalization before submit: strip invisible format characters, trim, lowercase. */
export function cleanEmail(value: string): string {
  return value.replace(FORMAT_CHARACTERS, '').trim().toLowerCase();
}
