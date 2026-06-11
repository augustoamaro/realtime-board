const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 10;
const VALID = /^[0-9a-z_-]{1,64}$/;

/** Generate a random, URL-safe, collision-resistant room id. */
export function createRoomId(): string {
  const bytes = new Uint8Array(ID_LENGTH);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) {
    out += ALPHABET[b % ALPHABET.length];
  }
  return out;
}

/** Whether a string is an acceptable room id (lowercase, url-safe, 1-64 chars). */
export function isValidRoomId(id: string): boolean {
  return VALID.test(id);
}
