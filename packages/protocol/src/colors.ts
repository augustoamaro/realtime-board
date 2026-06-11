/** Accessible, high-contrast hues used to identify users by color. */
export const USER_COLORS = [
  "#ef4444", // red
  "#f59e0b", // amber
  "#10b981", // emerald
  "#3b82f6", // blue
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#14b8a6", // teal
  "#f97316", // orange
] as const;

export type UserColor = (typeof USER_COLORS)[number];

/** Deterministically map a seed (e.g. a client id or name) to a palette color. */
export function pickColor(seed: string): UserColor {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % USER_COLORS.length;
  return USER_COLORS[index] as UserColor;
}
