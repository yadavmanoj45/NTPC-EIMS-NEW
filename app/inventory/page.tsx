"use client";

import React, { useState, useEffect, Suspense } from "react";
import AppShell from "@/components/layout/AppShell";
import { SkeletonTable } from "@/components/ui/SkeletonLoaders";
import {
  Package,
  Search,
  PackagePlus,
  Eye,
  Edit,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Calendar,
  Filter,
  Trash2,
  AlertTriangle,
  X,
  FileSpreadsheet,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sortAlphabetically } from "@/lib/utils/sortUtils";
import { computeStockStatus } from "@/lib/utils/stockStatus";
import CascadingCategoryFilter, {
  CategoryFilterValues,
  initialCategoryFilterValues,
} from "@/components/classification/CascadingCategoryFilter";
import { formatSerialForExcel } from "@/lib/utils/exportUtils";

export const dynamic = "force-dynamic";

function InventoryContent() {
  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const searchParams = useSearchParams();
  const urlStatus = searchParams?.get("status");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilters, setCategoryFilters] = useState<CategoryFilterValues>(initialCategoryFilterValues);
  const [statusFilter, setStatusFilter] = useState(urlStatus || "");
  const [locationFilter, setLocationFilter] = useState("");
  const [locations, setLocations] = useState<string[]>([]);

  useEffect(() => {
    if (urlStatus !== undefined && urlStatus !== null) {
      setStatusFilter(urlStatus);
      setPage(1);
    }
  }, [urlStatus]);

  // Date Filters
  const [datePreset, setDatePreset] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState<{ item: any; step: number } | null>(null);
  const [deleteConfirmCode, setDeleteConfirmCode] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        }

        setLocations(["Pagar Substation", "Sikri Electrical Store Room"]);
      } catch (e) {}
    }
    loadData();
  }, []);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryFilters.category) params.set("category", categoryFilters.category);
      if (categoryFilters.category1) params.set("category1", categoryFilters.category1);
      if (categoryFilters.category2) params.set("category2", categoryFilters.category2);
      if (categoryFilters.category3) params.set("category3", categoryFilters.category3);
      if (categoryFilters.category4) params.set("category4", categoryFilters.category4);
      if (categoryFilters.category5) params.set("category5", categoryFilters.category5);
      if (statusFilter) params.set("status", statusFilter);
      if (locationFilter) params.set("location", locationFilter);

      if (datePreset !== "ALL") {
        params.set("datePreset", datePreset);
        if (datePreset === "CUSTOM") {
          if (fromDate) params.set("fromDate", fromDate);
          if (toDate) params.set("toDate", toDate);
        }
      }

      params.set("page", page.toString());
      params.set("limit", "15");

      const res = await fetch(`/api/items?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        const fetchedItems = data.items || [];
        setItems(fetchedItems);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);

        // Dynamically include any existing stored locations from database items
        const defaultLocs = ["Pagar Substation", "Sikri Electrical Store Room"];
        const itemLocs = fetchedItems.map((i: any) => i.location).filter(Boolean);
        const combined = sortAlphabetically(Array.from(new Set([...defaultLocs, ...itemLocs])));
        setLocations(combined);
      }
    } catch (err) {
      console.error("Failed to fetch inventory", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [page, categoryFilters, statusFilter, locationFilter, datePreset]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchItems();
  };

  const handleCategoryFilterChange = (updated: CategoryFilterValues) => {
    setCategoryFilters(updated);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategoryFilters(initialCategoryFilterValues);
    setStatusFilter("");
    setLocationFilter("");
    setDatePreset("ALL");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const [exportingCsv, setExportingCsv] = useState(false);

  const handleExportCSV = async () => {
    setExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryFilters.category) params.set("category", categoryFilters.category);
      if (categoryFilters.category1) params.set("category1", categoryFilters.category1);
      if (categoryFilters.category2) params.set("category2", categoryFilters.category2);
      if (categoryFilters.category3) params.set("category3", categoryFilters.category3);
      if (categoryFilters.category4) params.set("category4", categoryFilters.category4);
      if (categoryFilters.category5) params.set("category5", categoryFilters.category5);
      if (statusFilter) params.set("status", statusFilter);
      if (locationFilter) params.set("location", locationFilter);
      params.set("limit", "10000");

      const res = await fetch(`/api/items?${params.toString()}`);
      const data = await res.json();
      if (!data.success) return;

      const exportRows = (data.items || []).map((i: any) => {
        const path = [i.category, i.category1, i.category2, i.category3, i.category4, i.category5]
          .filter(Boolean)
          .join(" › ");
        return {
          "Item Code": i.itemCode,
          "Material Register Serial Number": formatSerialForExcel(i.materialRegisterSerialNo),
          "Item Name": i.itemName,
          "Category": i.category || "",
          "Classification Path": path,
          "Quantity": i.quantity,
          "Unit": i.unit,
          "Storage Location": i.location || "",
          "Sub Location": i.subLocation || "",
          "Status": i.status,
          "Minimum Stock": i.minimumStock,
          "Maximum Stock": i.maximumStock,
          "Manufacturer": i.manufacturer || "",
          "Model Number": i.modelNumber || "",
          "Part Number": i.partNumber || "",
          "Barcode": i.barcode || "",
        };
      });

      const Papa = (await import("papaparse")).default;
      const csv = Papa.unparse(exportRows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `NML_Electrical_Inventory_All_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Export CSV failed", e);
    } finally {
      setExportingCsv(false);
    }
  };

  const getStatusBadge = (status: string, quantity?: number) => {
    const effectiveStatus = quantity !== undefined ? computeStockStatus(quantity) : status;
    switch (effectiveStatus) {
      case "IN_STOCK":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-extrabold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            IN STOCK
          </span>
        );
      case "LOW_STOCK":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-extrabold bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 rounded-full border border-amber-300 dark:border-amber-800 animate-soft-amber-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            LOW STOCK
          </span>
        );
      case "OUT_OF_STOCK":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-extrabold bg-red-50 text-red-800 dark:bg-red-950/80 dark:text-red-300 rounded-full border border-red-300 dark:border-red-800">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            OUT OF STOCK
          </span>
        );
      case "DATA_INTEGRITY_ERROR":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-extrabold bg-purple-50 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 rounded-full border border-purple-300 dark:border-purple-800">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            NEGATIVE STOCK ERROR
          </span>
        );
      default:
        return <span className="px-2.5 py-0.5 text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">{status}</span>;
    }
  };

  const openDeleteModal = (item: any) => {
    setDeleteModal({ item, step: 1 });
    setDeleteConfirmCode("");
    setDeleteError("");
  };

  const closeDeleteModal = () => {
    setDeleteModal(null);
    setDeleteConfirmCode("");
    setDeleteError("");
    setDeleteLoading(false);
  };

  const handleDeleteStep1 = () => {
    if (deleteModal) {
      setDeleteModal({ ...deleteModal, step: 2 });
      setDeleteConfirmCode("");
      setDeleteError("");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal) return;
    const { item } = deleteModal;

    if (deleteConfirmCode.trim() !== item.itemCode) {
      setDeleteError(`Code does not match. Please type "${item.itemCode}" exactly.`);
      return;
    }

    setDeleteLoading(true);
    setDeleteError("");

    try {
      const res = await fetch(`/api/items/${item.itemCode}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationCode: deleteConfirmCode.trim() }),
      });
      const data = await res.json();

      if (data.success) {
        closeDeleteModal();
        fetchItems(); // Refresh the list
      } else {
        setDeleteError(data.error || "Failed to delete item.");
      }
    } catch (err) {
      setDeleteError("Network error. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        {/* Header Title & Create Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              All Electrical Inventory Items ({total})
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Master catalog of electrical materials, switchgear, cables, motors, and accessories.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start">
            <button
              onClick={handleExportCSV}
              disabled={exportingCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs"
            >
              <FileSpreadsheet className={`w-4 h-4 text-emerald-600 dark:text-emerald-400 ${exportingCsv ? "animate-spin" : ""}`} />
              {exportingCsv ? "Exporting CSV..." : "Export Inventory CSV"}
            </button>

            {session?.role !== "VIEWER" && (
              <Link
                href="/inventory/add"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-md"
              >
                <PackagePlus className="w-4 h-4" /> Add Inventory Item
              </Link>
            )}
          </div>
        </div>

        {/* Enterprise Multi-Filter Suite Panel */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Filter className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Inventory Filters & Classification Suite
            </h2>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>

          <form onSubmit={handleSearchSubmit} className="space-y-4">
            {/* Row 1: Keyword Search & Quick Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Keyword Search */}
              <div className="lg:col-span-2 relative">
                <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Search Query
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Item Code, Name, Category, Location, Manufacturer, PO..."
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
              </div>

              {/* Stock Status Filter */}
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Stock Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="">All Stock Statuses</option>
                  <option value="IN_STOCK">IN STOCK</option>
                  <option value="LOW_STOCK">LOW STOCK</option>
                  <option value="OUT_OF_STOCK">OUT OF STOCK</option>
                </select>
              </div>

              {/* Location Filter */}
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Storage Location
                </label>
                <select
                  value={locationFilter}
                  onChange={(e) => {
                    setLocationFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="">All Storage Locations</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Dynamic Cascading Category Hierarchy Filter */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <CascadingCategoryFilter
                value={categoryFilters}
                onChange={handleCategoryFilterChange}
                compact
              />
            </div>

            {/* Row 3: Date Wise Filter Bar */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  Date Range Filter
                </label>
                <select
                  value={datePreset}
                  onChange={(e) => {
                    setDatePreset(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="ALL">All Dates (Lifetime)</option>
                  <option value="TODAY">Created / Purchased Today</option>
                  <option value="THIS_MONTH">Created / Purchased This Month</option>
                  <option value="THIS_YEAR">Created / Purchased This Year</option>
                  <option value="CUSTOM">Custom Date Range...</option>
                </select>
              </div>

              {datePreset === "CUSTOM" && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => {
                        setFromDate(e.target.value);
                        setPage(1);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => {
                        setToDate(e.target.value);
                        setPage(1);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>
                </>
              )}

              <div>
                <button
                  type="submit"
                  className="w-full bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white font-bold text-xs py-2 px-4 rounded-md transition-colors shadow-2xs"
                >
                  Apply Filter Query
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Inventory Data Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 dark:bg-slate-950 text-white font-semibold uppercase tracking-wider">
                  <th className="p-3">Item Code</th>
                  <th className="p-3">Material Register Serial Number</th>
                  <th className="p-3">Item Name</th>
                  <th className="p-3">Classification Path</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="p-3"><div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-48 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-36 bg-slate-100 dark:bg-slate-800/60 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-16 bg-slate-200 dark:bg-slate-800 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-28 bg-slate-100 dark:bg-slate-800/60 rounded" /></td>
                      <td className="p-3"><div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-800 rounded-full" /></td>
                      <td className="p-3 text-right"><div className="h-3.5 w-20 bg-slate-100 dark:bg-slate-800/60 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                      No electrical items match the current query or filters.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const path = [item.category, item.category1, item.category2, item.category3, item.category4, item.category5]
                      .filter(Boolean)
                      .join(" › ");

                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                        <td className="p-3 font-mono font-bold text-slate-900 dark:text-slate-100">{item.itemCode}</td>
                        <td className="p-3 font-mono">
                          {item.materialRegisterSerialNo ? (
                            <span className="font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800 text-[11px]">
                              {item.materialRegisterSerialNo}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                              Missing Reg. Sr. No.
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">{item.itemName}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={path}>
                          {path || "N/A"}
                        </td>
                        <td className="p-3 font-bold text-slate-900 dark:text-slate-100">
                          {item.quantity} <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">{item.unit}</span>
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300">{item.location}</td>
                        <td className="p-3">{getStatusBadge(item.status, item.quantity)}</td>
                        <td className="p-3 text-right space-x-1">
                          <Link
                            href={`/inventory/${item.itemCode}`}
                            className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 rounded inline-block"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>

                          {session?.role !== "VIEWER" && (
                            <>
                              <Link
                                href={`/inventory/${item.itemCode}/edit`}
                                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded inline-block"
                                title="Edit Item"
                              >
                                <Edit className="w-4 h-4" />
                              </Link>
                              <Link
                                href="/stock-in"
                                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded inline-block"
                                title="Stock IN"
                              >
                                <ArrowDownLeft className="w-4 h-4" />
                              </Link>
                              <Link
                                href="/stock-out"
                                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded inline-block"
                                title="Stock OUT"
                              >
                                <ArrowUpRight className="w-4 h-4" />
                              </Link>
                            </>
                          )}

                          <Link
                            href={`/generate-label?itemCode=${item.itemCode}`}
                            className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 rounded inline-block"
                            title="Print QR / Label"
                          >
                            <Printer className="w-4 h-4" />
                          </Link>

                          {session?.role === "ADMIN" && (
                            <button
                              onClick={() => openDeleteModal(item)}
                              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded inline-block transition-colors"
                              title="Delete Permanently"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <div>
                Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total items)
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== Two-Step Delete Confirmation Modal ===== */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md mx-4 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 bg-red-50 dark:bg-red-950/40 border-b border-red-100 dark:border-red-900/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-900/60 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-red-800 dark:text-red-300">
                    {deleteModal.step === 1 ? "Delete Item Permanently?" : "Final Confirmation Required"}
                  </h3>
                  <p className="text-[10px] text-red-600/70 dark:text-red-400/70 font-medium">
                    Step {deleteModal.step} of 2
                  </p>
                </div>
              </div>
              <button
                onClick={closeDeleteModal}
                className="p-1.5 text-red-400 hover:text-red-600 dark:text-red-500 dark:hover:text-red-300 rounded-md hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-5 py-5">
              {deleteModal.step === 1 ? (
                <>
                  <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-4 mb-4 border border-slate-200 dark:border-slate-700">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Item Code</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">{deleteModal.item.itemCode}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Quantity</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{deleteModal.item.quantity} {deleteModal.item.unit}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Item Name</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{deleteModal.item.itemName}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Location</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{deleteModal.item.location}</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-lg p-3 mb-1">
                    <p className="text-xs text-red-800 dark:text-red-300 font-medium leading-relaxed">
                      <strong>⚠ Warning:</strong> This action will <strong>permanently delete</strong> this item and all its associated records including stock transactions, material requests, transfers, returns, verifications, and adjustments. This action <strong>cannot be undone</strong>.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mb-4 leading-relaxed">
                    To confirm permanent deletion, type the item code <strong className="font-mono text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-1.5 py-0.5 rounded">{deleteModal.item.itemCode}</strong> in the box below:
                  </p>
                  <input
                    type="text"
                    value={deleteConfirmCode}
                    onChange={(e) => {
                      setDeleteConfirmCode(e.target.value);
                      setDeleteError("");
                    }}
                    placeholder={`Type ${deleteModal.item.itemCode} to confirm`}
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-red-500 focus:border-red-500 mb-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleDeleteConfirm();
                    }}
                  />
                  {deleteError && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-2 font-medium">{deleteError}</p>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <button
                onClick={closeDeleteModal}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              {deleteModal.step === 1 ? (
                <button
                  onClick={handleDeleteStep1}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Yes, I Want to Delete
                </button>
              ) : (
                <button
                  onClick={handleDeleteConfirm}
                  disabled={deleteLoading || deleteConfirmCode.trim() !== deleteModal.item.itemCode}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:bg-red-300 dark:disabled:bg-red-800/50 disabled:cursor-not-allowed rounded-md transition-colors shadow-sm flex items-center gap-1.5"
                >
                  {deleteLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Permanently
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function AllInventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center justify-center min-h-[60vh]">
          <RefreshCw className="w-6 h-6 animate-spin text-cyan-600 mb-2" />
          <span>Loading Inventory Catalog...</span>
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
