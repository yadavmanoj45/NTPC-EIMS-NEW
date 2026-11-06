/**
 * Frontend Query Builder for Stock Movement Audit Log
 */

export interface StockTransactionQueryOptions {
  search?: string;
  transactionType?: string;
  category?: string;
  category1?: string;
  category2?: string;
  category3?: string;
  category4?: string;
  itemId?: string;
  itemCode?: string;
  datePreset?: string;
  year?: number | string;
  fromDate?: string;
  toDate?: string;
  page?: number | string;
  limit?: number | string;
}

export function buildStockTransactionQuery(options: StockTransactionQueryOptions): string {
  const params = new URLSearchParams();

  if (options.search && options.search.trim()) {
    params.set("search", options.search.trim());
  }

  if (options.transactionType && options.transactionType !== "ALL") {
    params.set("transactionType", options.transactionType);
  }

  if (options.category && options.category.trim()) {
    params.set("category", options.category.trim());
  }

  if (options.category1 && options.category1.trim()) {
    params.set("category1", options.category1.trim());
  }

  if (options.category2 && options.category2.trim()) {
    params.set("category2", options.category2.trim());
  }

  if (options.category3 && options.category3.trim()) {
    params.set("category3", options.category3.trim());
  }

  if (options.category4 && options.category4.trim()) {
    params.set("category4", options.category4.trim());
  }

  if (options.itemId && options.itemId.trim()) {
    params.set("itemId", options.itemId.trim());
  }

  if (options.itemCode && options.itemCode.trim()) {
    params.set("itemCode", options.itemCode.trim());
  }

  if (options.datePreset && options.datePreset !== "ALL") {
    params.set("datePreset", options.datePreset);
  }

  if (options.datePreset === "YEARLY" && options.year) {
    params.set("year", String(options.year));
  }

  if (options.datePreset === "CUSTOM") {
    if (options.fromDate) params.set("fromDate", options.fromDate);
    if (options.toDate) params.set("toDate", options.toDate);
  }

  if (options.page) {
    params.set("page", String(options.page));
  }

  if (options.limit) {
    params.set("limit", String(options.limit));
  }

  const queryStr = params.toString();
  return queryStr ? `?${queryStr}` : "";
}
