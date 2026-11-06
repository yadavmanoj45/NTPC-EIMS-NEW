/**
 * Reusable Alphabetical Sorting Utility for NML Electric IMS
 * Case-insensitive A -> Z sorting helper using localeCompare.
 */

export function sortAlphabetically<T>(
  array: T[],
  keyExtractor?: (item: T) => string
): T[] {
  if (!array || array.length <= 1) return array;

  return [...array].sort((a, b) => {
    const valA = keyExtractor ? keyExtractor(a) : String(a);
    const valB = keyExtractor ? keyExtractor(b) : String(b);
    return valA.localeCompare(valB, undefined, {
      sensitivity: "base",
      numeric: true,
    });
  });
}
