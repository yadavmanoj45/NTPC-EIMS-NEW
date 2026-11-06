/**
 * Centralized Stock Status Business Logic — NTPC / NML EIMS
 * Location: Pagar Substation
 *
 * Exact Business Rule:
 * - LOW STOCK: Current available quantity is greater than 0 and strictly less than 10 (1 <= qty <= 9).
 * - IN STOCK: Current available quantity is 10 or greater (qty >= 10).
 * - OUT OF STOCK: Current available quantity is exactly 0 (qty === 0).
 * - DATA_INTEGRITY_ERROR: Negative quantity (qty < 0) treated as data integrity issue.
 */

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

export type StockStatusType = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "DATA_INTEGRITY_ERROR";

/**
 * Compute stock status strictly from current available quantity.
 * @param quantity Current available stock quantity
 * @param threshold Low stock threshold (defaults to 10)
 */
export function computeStockStatus(
  quantity: number | null | undefined,
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD
): StockStatusType {
  if (quantity === null || quantity === undefined) {
    return "OUT_OF_STOCK";
  }

  const qty = Number(quantity);
  if (isNaN(qty) || qty < 0) {
    return "DATA_INTEGRITY_ERROR";
  }
  if (qty === 0) {
    return "OUT_OF_STOCK";
  }
  if (qty > 0 && qty < threshold) {
    return "LOW_STOCK";
  }
  return "IN_STOCK";
}

/**
 * Returns Prisma `where` filter condition corresponding to a given stock status.
 */
export function getStockStatusPrismaFilter(
  status: string,
  threshold: number = DEFAULT_LOW_STOCK_THRESHOLD
): any {
  const upper = status.toUpperCase().trim();
  switch (upper) {
    case "LOW_STOCK":
      return {
        quantity: {
          gt: 0,
          lt: threshold,
        },
      };
    case "IN_STOCK":
      return {
        quantity: {
          gte: threshold,
        },
      };
    case "OUT_OF_STOCK":
      return {
        quantity: 0,
      };
    case "DATA_INTEGRITY_ERROR":
      return {
        quantity: {
          lt: 0,
        },
      };
    default:
      return undefined;
  }
}

/**
 * Builds full classification path string from category levels.
 */
export function getFullClassificationPath(item: {
  category?: string | null;
  category1?: string | null;
  category2?: string | null;
  category3?: string | null;
  category4?: string | null;
  category5?: string | null;
}): string {
  const parts = [
    item.category,
    item.category1,
    item.category2,
    item.category3,
    item.category4,
    item.category5,
  ].filter((p): p is string => Boolean(p && p.trim().length > 0));

  return parts.length > 0 ? parts.join(" > ") : "Uncategorized";
}
