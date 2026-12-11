/** "9+" instead of bigger numbers, so the bell's badge stays small. */
export function badgeText(count: number): string {
  return count > 9 ? '9+' : String(count)
}
