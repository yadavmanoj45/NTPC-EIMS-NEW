"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { History, Download, Search, RefreshCw, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { buildStockTransactionQuery } from "@/lib/utils/queryBuilder";
import CascadingCategoryFilter, {
  CategoryFilterValues,
  initialCategoryFilterValues,
} from "@/components/classification/CascadingCategoryFilter";

export default function TransactionsPage() {
  const [session, setSession] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState<number[]>([]);

  // Filter States
  const [search, setSearch] = useState("");
  const [transactionType, setTransactionType] = useState("ALL");
  const [categoryFilters, setCategoryFilters] = useState<CategoryFilterValues>(initialCategoryFilterValues);
  const [datePreset, setDatePreset] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [filterError, setFilterError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const yearsRes = await fetch("/api/stock-transactions/years");
        const yearsData = await yearsRes.json();
        if (yearsData.success && yearsData.years?.length) {
          setYears(yearsData.years);
          setSelectedYear(yearsData.years[0]);
        }
      } catch (e) {
        console.error(e);
      }
    }
    init();
  }, []);

  const fetchTransactions = async () => {
    setLoading(true);
    setFilterError(null);
    try {
      const queryStr = buildStockTransactionQuery({
        search,
        transactionType,
        category: categoryFilters.category,
        category1: categoryFilters.category1,
        category2: categoryFilters.category2,
        category3: categoryFilters.category3,
        category4: categoryFilters.category4,
        datePreset,
        year: datePreset === "YEARLY" ? selectedYear : undefined,
        fromDate: datePreset === "CUSTOM" ? fromDate : undefined,
        toDate: datePreset === "CUSTOM" ? toDate : undefined,
        page,
        limit: 20,
      });

      const res = await fetch(`/api/stock-transactions${queryStr}`);
      const data = await res.json();
      if (data.success) {
        setTransactions(data.data || []);
        setTotal(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      } else {
        setFilterError(data.error?.message || "Failed to fetch stock transactions");
      }
    } catch (e: any) {
      console.error(e);
      setFilterError(e.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [page, transactionType, categoryFilters, datePreset, selectedYear]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchTransactions();
  };

  const handleCategoryFilterChange = (updated: CategoryFilterValues) => {
    setCategoryFilters(updated);
    setPage(1);
  };

  const handleExportCSV = () => {
    const queryStr = buildStockTransactionQuery({
      search,
      transactionType,
      category: categoryFilters.category,
      category1: categoryFilters.category1,
      category2: categoryFilters.category2,
      category3: categoryFilters.category3,
      category4: categoryFilters.category4,
      datePreset,
      year: datePreset === "YEARLY" ? selectedYear : undefined,
      fromDate: datePreset === "CUSTOM" ? fromDate : undefined,
      toDate: datePreset === "CUSTOM" ? toDate : undefined,
    });

    window.open(`/api/stock-transactions/export${queryStr}`, "_blank");
  };

  const handleResetFilters = () => {
    setSearch("");
    setTransactionType("ALL");
    setCategoryFilters(initialCategoryFilterValues);
    setDatePreset("ALL");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        {/* Header Title & Export Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              Stock Movement Audit Log ({total})
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Server-filtered enterprise stock ledger for IN receipts, OUT issues, and audit verification.
            </p>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors shadow-md self-start"
          >
            <Download className="w-4 h-4" /> Export Filtered CSV
          </button>
        </div>

        {filterError && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-700 dark:text-red-300">
            {filterError}
          </div>
        )}

        {/* Audit Filter Panel */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-4">
          <form onSubmit={handleSearchSubmit} className="space-y-4">
            {/* Top Filter Row: Search, Transaction Type, Date Preset, Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {/* Search Input */}
              <div className="lg:col-span-3 relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Item Code, Name, Category, Ref, Issued To, Operator..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              {/* Transaction Type Filter */}
              <div>
                <select
                  value={transactionType}
                  onChange={(e) => {
                    setTransactionType(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="ALL" className="bg-white dark:bg-slate-900">All Types (IN & OUT)</option>
                  <option value="IN" className="bg-white dark:bg-slate-900">Stock IN Only</option>
                  <option value="OUT" className="bg-white dark:bg-slate-900">Stock OUT Only</option>
                </select>
              </div>

              {/* Date Preset Filter */}
              <div>
                <select
                  value={datePreset}
                  onChange={(e) => {
                    setDatePreset(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="ALL" className="bg-white dark:bg-slate-900">All Dates</option>
                  <option value="PREVIOUS_1_MONTH" className="bg-white dark:bg-slate-900">Previous 1 Month</option>
                  <option value="CURRENT_YEAR" className="bg-white dark:bg-slate-900">Current Year</option>
                  <option value="YEARLY" className="bg-white dark:bg-slate-900">Yearly</option>
                  <option value="CUSTOM" className="bg-white dark:bg-slate-900">Custom Range</option>
                </select>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-1.5 px-3 rounded-md transition-colors shadow-2xs"
                >
                  Apply Search
                </button>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md"
                  title="Reset Filters"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tree-Aware Category Filter Suite */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <CascadingCategoryFilter
                value={categoryFilters}
                onChange={handleCategoryFilterChange}
                compact
              />
            </div>
          </form>

          {/* Conditional Sub-Filters for Yearly & Custom Ranges */}
          {datePreset === "YEARLY" && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Select Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1 text-xs text-slate-900 dark:text-slate-100"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="bg-white dark:bg-slate-900">
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {datePreset === "CUSTOM" && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">From Date:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">To Date:</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  fetchTransactions();
                }}
                className="bg-slate-900 dark:bg-slate-800 text-white px-3 py-1 rounded text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-700"
              >
                Filter Dates
              </button>
            </div>
          )}
        </div>

        {/* Transactions Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">Type</th>
                  <th className="p-3">Transaction Date</th>
                  <th className="p-3">System Recorded At</th>
                  <th className="p-3">Material Register Serial Number</th>
                  <th className="p-3">Item Code & Name</th>
                  <th className="p-3">Classification Path</th>
                  <th className="p-3">Qty</th>
                  <th className="p-3">Stock Change</th>
                  <th className="p-3">Reference / Issued To</th>
                  <th className="p-3">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500 dark:text-slate-400">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                        <span>Loading stock movement ledger...</span>
                      </div>
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-500 dark:text-slate-400 italic">
                      No stock movement transactions match the selected filters.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const categoryPath = [tx.category, tx.category1, tx.category2, tx.category3, tx.category4]
                      .filter(Boolean)
                      .join(" › ");

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3">
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                              tx.transactionType === "IN"
                                ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300"
                                : "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            {tx.transactionType === "IN" ? "STOCK IN" : tx.transactionType === "OUT" ? "STOCK OUT" : tx.transactionType}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {tx.actualTransactionDateFormatted || tx.transactionDateFormatted ? (
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              {tx.actualTransactionDateFormatted || tx.transactionDateFormatted}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic font-mono">-</span>
                          )}
                        </td>
                        <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono text-[11px]">
                          {new Date(tx.systemRecordedAt || tx.recordedAt || tx.timestamp).toLocaleString()}
                        </td>
                        <td className="p-3 font-mono">
                          {tx.materialRegisterSerialNo || tx.item?.materialRegisterSerialNo ? (
                            <span className="font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800 text-[11px]">
                              {tx.materialRegisterSerialNo || tx.item.materialRegisterSerialNo}
                            </span>
                          ) : (
                            <span className="text-amber-500/70 italic text-[11px]">Missing</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">[{tx.item?.itemCode}]</span>{" "}
                          <span className="font-medium text-slate-900 dark:text-slate-200">{tx.item?.itemName}</span>
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={categoryPath}>
                          {categoryPath}
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-white">
                          {tx.quantity} <span className="text-[10px] font-normal text-slate-500">{tx.unit || ""}</span>
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 font-mono">
                          {tx.previousStock} → <span className="font-bold text-slate-900 dark:text-white">{tx.newStock}</span>
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300">
                          {tx.issuedTo ? (
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">{tx.issuedTo}</span>
                              {tx.department && <span className="text-[10px] text-slate-400 block">{tx.department}</span>}
                            </div>
                          ) : (
                            tx.reference || "-"
                          )}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400">{tx.operator?.name || tx.operator?.id}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} Transactions Total)
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
