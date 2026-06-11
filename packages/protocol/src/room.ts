const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 10;
const VALID = /^[0-9a-z_-]{1,64}$/;
// Largest multiple of the alphabet size that fits in a byte: rejecting bytes
// above it keeps every character exactly equally likely (no modulo bias).
const UNBIASED_LIMIT = 256 - (256 % ALPHABET.length);

/** Generate a random, URL-safe, collision-resistant room id. */
export function createRoomId(): string {
  let out = "";
  while (out.length < ID_LENGTH) {
    const bytes = new Uint8Array(ID_LENGTH * 2);
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < UNBIASED_LIMIT && out.length < ID_LENGTH) {
        out += ALPHABET[b % ALPHABET.length];
      }
    }
  }
  return out;
}

/** Whether a string is an acceptable room id (lowercase, url-safe, 1-64 chars). */
export function isValidRoomId(id: string): boolean {
  return VALID.test(id);
}
