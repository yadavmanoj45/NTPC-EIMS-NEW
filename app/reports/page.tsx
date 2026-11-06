"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { FileBarChart, Download, Filter, RefreshCw, Printer, Calendar } from "lucide-react";
import Papa from "papaparse";
import { formatSerialForExcel } from "@/lib/utils/exportUtils";

export default function ReportsPage() {
  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [reportType, setReportType] = useState("SUMMARY"); // SUMMARY, IN, OUT, LOW_STOCK, CATEGORY
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const [itemsRes, txRes, catRes] = await Promise.all([
          fetch("/api/items?limit=5000"),
          fetch("/api/transactions?limit=100"),
          fetch("/api/master/tree"),
        ]);

        const itemsData = await itemsRes.json();
        const txData = await txRes.json();
        const catData = await catRes.json();

        if (itemsData.success) setItems(itemsData.items || []);
        if (txData.success) setTransactions(txData.data || []);
        if (catData.success) setCategories(catData.data || []);
      } catch (err) {
        console.error("Failed to load reports data", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const getFilteredItems = () => {
    let list = [...items];
    if (selectedCategory) {
      list = list.filter((i) => i.category === selectedCategory);
    }
    if (selectedStatus) {
      list = list.filter((i) => i.status === selectedStatus);
    }

    if (reportType === "LOW_STOCK") {
      list = list.filter((i) => i.quantity > 0 && i.quantity < 10);
    } else if (reportType === "OUT_OF_STOCK") {
      list = list.filter((i) => i.quantity === 0);
    }

    return list;
  };

  const filteredItems = getFilteredItems();

  const handleExportCSV = () => {
    const csvRows = filteredItems.map((item) => {
      const specString = item.specifications
        ? item.specifications
            .map((s: any) => `${s.specificationDefinition?.label || "Spec"}:${s.value}`)
            .join(" | ")
        : "";

      const path = [
        item.category,
        item.category1,
        item.category2,
        item.category3,
        item.category4,
        item.category5,
      ]
        .filter(Boolean)
        .join(" › ");

      return {
        "Item Code": item.itemCode,
        "Material Register Serial Number": formatSerialForExcel(item.materialRegisterSerialNo),
        "Item Name": item.itemName,
        "Category": item.category,
        "Category 1": item.category1 || "",
        "Category 2": item.category2 || "",
        "Category 3": item.category3 || "",
        "Category 4": item.category4 || "",
        "Category 5": item.category5 || "",
        "Category Other": item.categoryOther || "",
        "Category 1 Other": item.category1Other || "",
        "Category 2 Other": item.category2Other || "",
        "Category 3 Other": item.category3Other || "",
        "Category 4 Other": item.category4Other || "",
        "Category 5 Other": item.category5Other || "",
        "Classification Path": path,
        "Specifications": specString,
        "Quantity": item.quantity,
        "Unit": item.unit,
        "Storage Location": item.location,
        "Minimum Stock": item.minimumStock,
        "Maximum Stock": item.maximumStock,
        "Status": item.status,
        "Created Date": new Date(item.createdAt).toISOString().slice(0, 10),
      };
    });

    const csv = Papa.unparse(csvRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `NML_Electrical_Inventory_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppShell userSession={session}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileBarChart className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              Reports & CSV Export Suite
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Generate stock movement reports, low stock audits, and complete CSV ledger exports.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs"
            >
              <Printer className="w-4 h-4" /> Print Report
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 shadow-md transition-colors"
            >
              <Download className="w-4 h-4" /> Export CSV Report
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">Report Module</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
              >
                <option value="SUMMARY" className="bg-white dark:bg-slate-900">Stock Summary Report</option>
                <option value="LOW_STOCK" className="bg-white dark:bg-slate-900">Low Stock Threshold Report</option>
                <option value="OUT_OF_STOCK" className="bg-white dark:bg-slate-900">Out of Stock Audit Report</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">Filter Top Category</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
              >
                <option value="" className="bg-white dark:bg-slate-900">All Categories (16)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name} className="bg-white dark:bg-slate-900">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1">Stock Status</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
              >
                <option value="" className="bg-white dark:bg-slate-900">All Statuses</option>
                <option value="IN_STOCK" className="bg-white dark:bg-slate-900">IN STOCK</option>
                <option value="LOW_STOCK" className="bg-white dark:bg-slate-900">LOW STOCK</option>
                <option value="OUT_OF_STOCK" className="bg-white dark:bg-slate-900">OUT OF STOCK</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={() => {
                  setSelectedCategory("");
                  setSelectedStatus("");
                  setReportType("SUMMARY");
                }}
                className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs py-1.5 px-3 rounded-md transition-colors flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reset Filters
              </button>
            </div>
          </div>
        </div>

        {/* Report Preview Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden print-area">
          <div className="p-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              NML ELECTRIC IMS — {reportType} REPORT ({filteredItems.length} Records)
            </span>
            <span className="text-[10px] text-slate-400">Generated on {new Date().toLocaleDateString()}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold uppercase border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">Item Code</th>
                  <th className="p-3">Material Register Serial Number</th>
                  <th className="p-3">Item Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Classification Path</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                      Generating report data...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400 italic">
                      No records match the selected report filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{item.itemCode}</td>
                      <td className="p-3 font-mono">
                        {item.materialRegisterSerialNo ? (
                          <span className="font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                            {item.materialRegisterSerialNo}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded text-[10px] font-bold">
                            Missing
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-medium text-slate-900 dark:text-slate-200">{item.itemName}</td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">{item.category}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-400">
                        {[item.category, item.category1, item.category2, item.category3].filter(Boolean).join(" › ")}
                      </td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">{item.location}</td>
                      <td className="p-3">
                        <span className="font-bold text-[10px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
