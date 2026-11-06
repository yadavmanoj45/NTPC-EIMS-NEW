"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import MotionCard from "@/components/ui/MotionCard";
import PageTransition from "@/components/ui/PageTransition";
import CreateReturnModal from "@/components/returns/CreateReturnModal";
import ReturnDetailModal from "@/components/returns/ReturnDetailModal";
import {
  Undo2,
  RefreshCw,
  Plus,
  Clock,
  ShieldCheck,
  Trash2,
  Search,
  Filter,
  Loader2,
  Download,
} from "lucide-react";
import { formatSerialForExcel } from "@/lib/utils/exportUtils";

export default function ReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSession, setUserSession] = useState<any>(null);

  // Filters
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedCondition, setSelectedCondition] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<any | null>(null);

  // Fetch session
  useEffect(() => {
    async function fetchUserSession() {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (json.success) {
          setUserSession(json.user || json.data);
        }
      } catch (err) {
        console.error("Failed to load user session", err);
      }
    }
    fetchUserSession();
  }, []);

  // Fetch returns
  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/returns?status=${encodeURIComponent(selectedStatus)}&condition=${encodeURIComponent(selectedCondition)}`);
      const json = await res.json();
      if (json.success) setReturns(json.data || []);
    } catch (err) {
      console.error("Failed to fetch returns data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedStatus, selectedCondition]);

  // KPI Statistics
  const totalReturns = returns.length;
  const pendingInspection = returns.filter((r) => r.status === "PENDING_INSPECTION").length;
  const restockedCount = returns.filter((r) => r.status === "RETURNED_TO_STOCK").length;
  const scrappedCount = returns.filter((r) => r.status === "SCRAPPED" || r.status === "REJECTED").length;

  const filteredReturns = returns.filter(
    (r) =>
      r.returnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.returnedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.item?.itemName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.item?.itemCode?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleExportCSV = async () => {
    try {
      const Papa = (await import("papaparse")).default;
      const rows = filteredReturns.map((ret) => ({
        "Return Number": ret.returnNumber,
        "Material Register Serial Number": formatSerialForExcel(ret.item?.materialRegisterSerialNo),
        "Item Code": ret.item?.itemCode || "",
        "Item Name": ret.item?.itemName || "",
        "Quantity": ret.quantity,
        "Unit": ret.item?.unit || "",
        "Condition": ret.condition,
        "Storage Location": ret.item?.location || "",
        "Returned By": ret.returnedBy,
        "Department": ret.department,
        "Status": ret.status,
        "Reason": ret.reason || "",
        "Created Date": new Date(ret.createdAt).toISOString().slice(0, 10),
      }));
      const csv = Papa.unparse(rows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `NML_Material_Returns_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
    }
  };

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
      PENDING_INSPECTION: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      RETURNED_TO_STOCK: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      SCRAPPED: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30",
      REJECTED: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
    };
    return (
      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${colors[status] || "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400"}`}>
        {status}
      </span>
    );
  };

  const conditionBadge = (condition: string) => {
    const colors: Record<string, string> = {
      GOOD: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
      DAMAGED: "text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20",
      DEFECTIVE: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
      NEEDS_REPAIR: "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/20",
    };
    return (
      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${colors[condition] || "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400"}`}>
        {condition}
      </span>
    );
  };

  return (
    <AppShell userSession={userSession}>
      <PageTransition>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl transition-colors">
            <div>
              <div className="flex items-center gap-2">
                <Undo2 className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  Material Returns & Inspection Engine
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Logging surplus/damaged material returns, inspection sign-off, and restocking control
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchData}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                title="Refresh Data"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                onClick={handleExportCSV}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 shadow-2xs"
                title="Export Returns CSV"
              >
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Export Returns CSV</span>
              </button>

              {userSession?.role !== "VIEWER" && (
                <button
                  onClick={() => setIsCreateOpen(true)}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-2 shadow-lg shadow-purple-950/20 dark:shadow-purple-950/50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Material Return</span>
                </button>
              )}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Returns</span>
                <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-600 dark:text-purple-400">
                  <Undo2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 font-mono">{totalReturns}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Material return logs created</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending Inspection</span>
                <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-600 dark:text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">{pendingInspection}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Awaiting manager sign-off</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Returned to Stock</span>
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{restockedCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Restocked into inventory</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Scrapped / Rejected</span>
                <div className="p-2 bg-slate-500/10 border border-slate-500/30 rounded-lg text-slate-600 dark:text-slate-400">
                  <Trash2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-700 dark:text-slate-300 font-mono">{scrappedCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Damaged or rejected items</span>
              </div>
            </MotionCard>
          </div>

          {/* Controls & Filter Bar */}
          <div className="p-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3 backdrop-blur-md shadow-sm dark:shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search number, requester, department, material..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300">
                  <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING_INSPECTION">Pending Inspection</option>
                    <option value="RETURNED_TO_STOCK">Returned to Stock</option>
                    <option value="SCRAPPED">Scrapped</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300">
                  <select
                    value={selectedCondition}
                    onChange={(e) => setSelectedCondition(e.target.value)}
                    className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="ALL">All Conditions</option>
                    <option value="GOOD">Good</option>
                    <option value="DAMAGED">Damaged</option>
                    <option value="DEFECTIVE">Defective</option>
                    <option value="NEEDS_REPAIR">Needs Repair</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Returns Data Table */}
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden backdrop-blur-md shadow-sm dark:shadow-2xl">
            {loading ? (
              <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-purple-600 dark:text-purple-400" />
                Loading material return records...
              </div>
            ) : filteredReturns.length === 0 ? (
              <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs">
                No material return records found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Return No</th>
                      <th className="py-3 px-4">Material Register Serial Number</th>
                      <th className="py-3 px-4">Material Name</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4 text-right">Quantity</th>
                      <th className="py-3 px-4">Condition</th>
                      <th className="py-3 px-4">Returned By</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {filteredReturns.map((ret) => (
                      <tr key={ret.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-purple-600 dark:text-purple-400">{ret.returnNumber}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {ret.item?.materialRegisterSerialNo ? (
                            <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[11px]">
                              {ret.item.materialRegisterSerialNo}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {ret.item?.itemName}
                          <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400">{ret.item?.itemCode}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{ret.item?.location}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {ret.quantity} {ret.item?.unit}
                        </td>
                        <td className="py-3 px-4">{conditionBadge(ret.condition)}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {ret.returnedBy}
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">{ret.department}</span>
                        </td>
                        <td className="py-3 px-4">{statusBadge(ret.status)}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setSelectedReturn(ret)}
                            className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded text-xs font-medium transition-colors border border-slate-200 dark:border-slate-700"
                          >
                            {ret.status === "PENDING_INSPECTION" && (userSession?.role === "ADMIN" || userSession?.role === "STORE_MANAGER")
                              ? "Inspect Return"
                              : "View Log"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modals */}
        <CreateReturnModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSuccess={fetchData}
        />

        <ReturnDetailModal
          materialReturn={selectedReturn}
          userRole={userSession?.role}
          userName={userSession?.name}
          isOpen={Boolean(selectedReturn)}
          onClose={() => setSelectedReturn(null)}
          onRefresh={fetchData}
        />
      </PageTransition>
    </AppShell>
  );
}
