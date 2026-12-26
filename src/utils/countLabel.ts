/** Hebrew says the singular differently ("שקילה אחת", not "1 שקילות"). */
export function countLabel(count: number, one: string, many: string): string {
  return count === 1 ? one : `${count} ${many}`;
}
