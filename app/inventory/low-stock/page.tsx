"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Search,
  Package,
  Eye,
  ArrowDownLeft,
  RefreshCw,
  FileSpreadsheet,
  Layers,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Filter,
  PackageCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LowStockItemsPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters & Sorting
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("quantity");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // CSV Download State
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    async function initSession() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        } else {
          router.push("/login");
        }

        const catRes = await fetch("/api/master/tree");
        const catData = await catRes.json();
        if (catData.success && catData.data) {
          const topCats = catData.data.filter((c: any) => c.level === 0).map((c: any) => c.name);
          setCategories(topCats);
        }
      } catch (e) {
        console.error("Initialization error:", e);
      }
    }
    initSession();
  }, [router]);

  const fetchLowStockItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryFilter) params.set("category", categoryFilter);
      if (locationFilter) params.set("location", locationFilter);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      params.set("page", page.toString());
      params.set("limit", "15");

      const res = await fetch(`/api/inventory/low-stock?${params.toString()}`);
      const data = await res.json();

      if (data.success) {
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);

        // Derive unique locations
        const locSet = new Set<string>(["Pagar Substation", "Sikri Electrical Store Room"]);
        (data.items || []).forEach((i: any) => {
          if (i.location) locSet.add(i.location);
        });
        setLocations(Array.from(locSet));
      }
    } catch (err) {
      console.error("Failed to fetch low stock items:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLowStockItems();
  }, [page, categoryFilter, locationFilter, sortBy, sortOrder]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLowStockItems();
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setLocationFilter("");
    setSortBy("quantity");
    setSortOrder("asc");
    setPage(1);
  };

  // Authoritative CSV Export (contains all matching items across all pagination pages)
  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    setDownloadError(null);

    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryFilter) params.set("category", categoryFilter);
      if (locationFilter) params.set("location", locationFilter);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      params.set("export", "true");

      const res = await fetch(`/api/inventory/low-stock?${params.toString()}`);
      const data = await res.json();

      if (!data.success || !data.items || data.items.length === 0) {
        setDownloadError("No low stock items available to export.");
        return;
      }

      // Mandatory CSV Columns according to section 4 specifications
      const headers = [
        "Item Code",
        "Item Name",
        "Category 1",
        "Category 2",
        "Category 3",
        "Full Classification Path",
        "Current Available Quantity",
        "Unit of Measurement",
        "Storage Location",
        "Manufacturer",
        "Stock Status",
        "Last Updated",
      ];

      // Escape string for Excel CSV compatibility
      const escapeCsvField = (val: any) => {
        if (val === null || val === undefined) return "";
        const str = String(val).trim();
        if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const rows: string[] = [];
      // Add CSV Header Row
      rows.push(headers.map(escapeCsvField).join(","));

      // Add Data Rows for every low stock item
      data.items.forEach((item: any) => {
        const lastUpdatedStr = item.updatedAt
          ? new Date(item.updatedAt).toISOString().replace("T", " ").substring(0, 19)
          : "";

        const rowValues = [
          item.itemCode || "",
          item.itemName || "",
          item.category1 || item.category || "",
          item.category2 || "",
          item.category3 || "",
          item.fullClassificationPath || item.category || "",
          item.quantity !== undefined ? item.quantity : 0,
          item.unit || "Numbers",
          item.location || "Pagar Substation",
          item.manufacturer || "",
          item.status || "LOW_STOCK",
          lastUpdatedStr,
        ];
        rows.push(rowValues.map(escapeCsvField).join(","));
      });

      // UTF-8 with BOM (\uFEFF) for Microsoft Excel compatibility
      const csvContent = "\uFEFF" + rows.join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      link.href = url;
      link.download = `NML_Pagar_Substation_Low_Stock_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("CSV Download Error:", err);
      setDownloadError(err.message || "Failed to download Low Stock CSV.");
    } finally {
      setDownloadingCsv(false);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-page-enter">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Inventory Reorder Threshold
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Pagar Substation • NTPC Mining Limited (NML)
              </span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2">
              Low Stock Items Monitoring
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Authoritative list of all materials with current available balance between 1 and 9 units (Quantity &lt; 10).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadCsv}
              disabled={downloadingCsv || total === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-2xs cursor-pointer"
              title="Export all matching low stock items to Microsoft Excel CSV"
            >
              {downloadingCsv ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Generating CSV...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download Low Stock CSV
                </>
              )}
            </button>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>

            <Link
              href="/inventory"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs"
            >
              <Package className="w-4 h-4" />
              All Inventory
            </Link>
          </div>
        </div>

        {/* Status Notification / Error */}
        {downloadError && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{downloadError}</span>
          </div>
        )}

        {/* Summary Metric Ribbon */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block">
                Total Low Stock Items
              </span>
              <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
                {total}
              </span>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block">
                Standard Business Rule
              </span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                1 &le; Available Qty &lt; 10
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Threshold default = 10 units</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 block">
                Current Filter State
              </span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {categoryFilter ? categoryFilter : "All Categories"}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Location: {locationFilter ? locationFilter : "All Stores"}
              </span>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Layers className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Item Code, Material Name, Specification, or Manufacturer..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg transition shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                Search
              </button>

              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition"
              >
                Reset
              </button>
            </div>
          </form>

          {/* Secondary Controls: Category & Sort */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-500 font-medium">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Location:</span>
              <select
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <option value="">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-slate-500 font-medium">Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <option value="quantity">Available Quantity</option>
                <option value="itemName">Material Name</option>
                <option value="itemCode">Item Code</option>
                <option value="updatedAt">Last Updated</option>
              </select>

              <button
                type="button"
                onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                className="px-2 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700"
                title="Toggle sort direction"
              >
                {sortOrder === "asc" ? "▲ Asc" : "▼ Desc"}
              </button>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-600" />
              Low Stock Items Table ({total} Total Records)
            </span>
            <span className="text-slate-500">
              Showing page {page} of {totalPages}
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-cyan-600" />
              <span>Loading low stock materials...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <PackageCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                No Low Stock Items Found
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {search || categoryFilter || locationFilter
                  ? "No materials match the active search/filters within the 1–9 stock threshold."
                  : "All inventory items at CBCMP Pagar Substation currently have healthy stock (>= 10 units) or are recorded as out of stock."}
              </p>
              {(search || categoryFilter || locationFilter) && (
                <button
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-cyan-600 hover:underline"
                >
                  Clear Active Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Item Code</th>
                    <th className="p-3">Material Name</th>
                    <th className="p-3">Classification Path</th>
                    <th className="p-3 text-right">Available Qty</th>
                    <th className="p-3">Unit</th>
                    <th className="p-3">Storage Location</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition group"
                    >
                      <td className="p-3 font-mono font-bold text-cyan-700 dark:text-cyan-400">
                        <Link href={`/inventory/${item.itemCode}`} className="hover:underline">
                          {item.itemCode}
                        </Link>
                      </td>
                      <td className="p-3 font-semibold text-slate-900 dark:text-white max-w-xs truncate">
                        <Link href={`/inventory/${item.itemCode}`} className="hover:text-cyan-600 transition" title={item.itemName}>
                          {item.itemName}
                        </Link>
                      </td>
                      <td className="p-3 text-slate-500 dark:text-slate-400 max-w-xs truncate" title={item.fullClassificationPath}>
                        {item.fullClassificationPath}
                      </td>
                      <td className="p-3 text-right font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                        {item.quantity}
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">
                        {item.unit}
                      </td>
                      <td className="p-3 text-slate-600 dark:text-slate-400">
                        {item.location}
                      </td>
                      <td className="p-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-extrabold bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 rounded-full border border-amber-300 dark:border-amber-800 animate-soft-amber-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          LOW STOCK
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        <Link
                          href={`/inventory/${item.itemCode}`}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 transition"
                          title="View Material 360°"
                        >
                          <Eye className="w-3 h-3 text-slate-500" />
                          View
                        </Link>

                        <Link
                          href={`/stock-in?itemCode=${item.itemCode}`}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-cyan-600 hover:bg-cyan-700 rounded transition"
                          title="Receive Stock IN Voucher"
                        >
                          <ArrowDownLeft className="w-3 h-3" />
                          Stock IN
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Showing {items.length} of {total} low stock items
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5 inline mr-1" />
                  Prev
                </button>
                <span className="px-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5 inline ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
