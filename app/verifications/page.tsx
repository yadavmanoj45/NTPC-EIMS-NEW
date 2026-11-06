"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import CreateVerificationModal from "@/components/verifications/CreateVerificationModal";
import VerificationDetailModal from "@/components/verifications/VerificationDetailModal";
import AdjustmentDetailModal from "@/components/verifications/AdjustmentDetailModal";
import {
  CheckSquare,
  Plus,
  Search,
  Filter,
  Sliders,
  AlertTriangle,
  Clock,
  ShieldCheck,
  RefreshCw,
  Loader2,
  Download,
} from "lucide-react";
import { escapeCsvCell, formatSerialForExcel } from "@/lib/utils/exportUtils";

export default function VerificationsPage() {
  const [activeTab, setActiveTab] = useState<"verifications" | "adjustments">("verifications");
  const [verifications, setVerifications] = useState<any[]>([]);
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSession, setUserSession] = useState<any>(null);
  const [userRole, setUserRole] = useState("VIEWER");
  const [userName, setUserName] = useState("");

  // Filters
  const [selectedLocation, setSelectedLocation] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [locations, setLocations] = useState<string[]>([]);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState<any | null>(null);
  const [selectedAdjustment, setSelectedAdjustment] = useState<any | null>(null);

  // Fetch current user role & session
  useEffect(() => {
    async function fetchUserSession() {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (json.success && json.user) {
          setUserSession(json.user);
          setUserRole(json.user.role || "VIEWER");
          setUserName(json.user.name || "");
        }
      } catch (err) {
        console.error("Failed to load user session", err);
      }
    }
    fetchUserSession();
  }, []);

  // Fetch locations master
  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/master/locations");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setLocations(json.data.map((l: any) => l.name));
        }
      } catch (err) {
        console.error("Failed to fetch locations", err);
      }
    }
    fetchLocations();
  }, []);

  // Fetch verifications & adjustments
  const fetchData = async () => {
    setLoading(true);
    try {
      const [verRes, adjRes] = await Promise.all([
        fetch(`/api/stock-verifications?location=${encodeURIComponent(selectedLocation)}&status=${encodeURIComponent(selectedStatus)}`),
        fetch(`/api/stock-adjustments?location=${encodeURIComponent(selectedLocation)}&status=${encodeURIComponent(selectedStatus)}`),
      ]);

      const verJson = await verRes.json();
      const adjJson = await adjRes.json();

      if (verJson.success) setVerifications(verJson.data || []);
      if (adjJson.success) setAdjustments(adjJson.data || []);
    } catch (err) {
      console.error("Failed to fetch verifications data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedLocation, selectedStatus]);

  // KPI Statistics
  const totalSessions = verifications.length;
  const pendingApprovals = verifications.filter((v) => v.status === "SUBMITTED").length;
  const totalVariances = verifications.reduce((sum, v) => sum + (v.totalVarianceCount || 0), 0);
  const completedAdjustments = adjustments.filter((a) => a.status === "COMPLETED").length;

  const filteredVerifications = verifications.filter(
    (v) =>
      v.verificationNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.verifiedBy.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAdjustments = adjustments.filter(
    (a) =>
      a.adjustmentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.item?.itemName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.item?.itemCode?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
      DRAFT: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700",
      SUBMITTED: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      APPROVED: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30",
      REJECTED: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
      COMPLETED: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    };
    return (
      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${colors[status] || "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>
        {status}
      </span>
    );
  };

  const handleExportCSV = () => {
    if (activeTab === "verifications") {
      const headers = [
        "Verification Number",
        "Status",
        "Date",
        "Location",
        "Verified By",
        "Approved By",
        "Item Code",
        "Material Register Serial Number",
        "Material Name",
        "System Qty",
        "Physical Qty",
        "Variance",
        "Item Status",
      ];
      const rows: string[] = [headers.join(",")];
      filteredVerifications.forEach((v) => {
        if (v.items && v.items.length > 0) {
          v.items.forEach((item: any) => {
            rows.push(
              [
                escapeCsvCell(v.verificationNumber),
                escapeCsvCell(v.status),
                escapeCsvCell(new Date(v.createdAt).toLocaleDateString()),
                escapeCsvCell(v.location),
                escapeCsvCell(v.verifiedBy),
                escapeCsvCell(v.approvedBy || ""),
                escapeCsvCell(item.item?.itemCode || ""),
                formatSerialForExcel(item.item?.materialRegisterSerialNo || ""),
                escapeCsvCell(item.item?.itemName || ""),
                item.systemQty ?? 0,
                item.physicalQty ?? 0,
                item.variance ?? 0,
                escapeCsvCell(item.status || ""),
              ].join(",")
            );
          });
        } else {
          rows.push(
            [
              escapeCsvCell(v.verificationNumber),
              escapeCsvCell(v.status),
              escapeCsvCell(new Date(v.createdAt).toLocaleDateString()),
              escapeCsvCell(v.location),
              escapeCsvCell(v.verifiedBy),
              escapeCsvCell(v.approvedBy || ""),
              "",
              "",
              "",
              0,
              0,
              0,
              "",
            ].join(",")
          );
        }
      });
      const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Physical_Verifications_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const headers = [
        "Adjustment Number",
        "Verification Number",
        "Status",
        "Date",
        "Location",
        "Item Code",
        "Material Register Serial Number",
        "Material Name",
        "Current Stock",
        "Physical Count",
        "Adjustment Qty",
        "Unit",
        "Reason",
      ];
      const rows: string[] = [headers.join(",")];
      filteredAdjustments.forEach((adj) => {
        rows.push(
          [
            escapeCsvCell(adj.adjustmentNumber),
            escapeCsvCell(adj.verification?.verificationNumber || ""),
            escapeCsvCell(adj.status),
            escapeCsvCell(new Date(adj.createdAt).toLocaleDateString()),
            escapeCsvCell(adj.location),
            escapeCsvCell(adj.item?.itemCode || ""),
            formatSerialForExcel(adj.item?.materialRegisterSerialNo || ""),
            escapeCsvCell(adj.item?.itemName || ""),
            adj.currentStock ?? 0,
            adj.physicalCount ?? 0,
            adj.adjustmentQty ?? 0,
            escapeCsvCell(adj.item?.unit || ""),
            escapeCsvCell(adj.reason || ""),
          ].join(",")
        );
      });
      const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Stock_Adjustments_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <AppShell userSession={userSession}>
      <div className="space-y-6">
        {/* Top Command Bar */}
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CheckSquare className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Physical Stock Verification Engine</h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Controlled physical count audit, variance detection, and stock adjustment reconciliation
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-2 transition-all shadow-2xs"
              title="Export Current View to CSV with Material Register Serial Numbers"
            >
              <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              Export {activeTab === "verifications" ? "Verifications" : "Adjustments"} CSV
            </button>

            <button
              onClick={fetchData}
              className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {userRole !== "VIEWER" && (
              <button
                onClick={() => setIsCreateOpen(true)}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold rounded-lg shadow-md transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Start Physical Verification
              </button>
            )}
          </div>
        </div>

        {/* KPI Dashboard Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Sessions</span>
              <CheckSquare className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2 font-mono">{totalSessions}</p>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Physical count sessions recorded</span>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending Approvals</span>
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2 font-mono">{pendingApprovals}</p>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Awaiting manager verification</span>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Variances</span>
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
            </div>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-2 font-mono">{totalVariances}</p>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Discrepancy items detected</span>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Adjusted & Ledgered</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2 font-mono">{completedAdjustments}</p>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Stock updates executed</span>
          </div>
        </div>

        {/* Navigation Tabs & Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          {/* Tabs */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("verifications")}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "verifications"
                  ? "bg-cyan-600/10 dark:bg-cyan-600/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              Physical Verifications ({verifications.length})
            </button>

            <button
              onClick={() => setActiveTab("adjustments")}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                activeTab === "adjustments"
                  ? "bg-cyan-600/10 dark:bg-cyan-600/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Sliders className="w-4 h-4" />
              Stock Adjustments ({adjustments.length})
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300">
              <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL" className="bg-white dark:bg-slate-900">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc} className="bg-white dark:bg-slate-900">
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL" className="bg-white dark:bg-slate-900">All Statuses</option>
                <option value="DRAFT" className="bg-white dark:bg-slate-900">Draft</option>
                <option value="SUBMITTED" className="bg-white dark:bg-slate-900">Submitted</option>
                <option value="APPROVED" className="bg-white dark:bg-slate-900">Approved</option>
                <option value="COMPLETED" className="bg-white dark:bg-slate-900">Completed</option>
                <option value="REJECTED" className="bg-white dark:bg-slate-900">Rejected</option>
              </select>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder="Search number, material..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500 w-48"
              />
            </div>
          </div>
        </div>

        {/* Main Content Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/40 shadow-2xs overflow-hidden">
          {loading ? (
            <div className="py-20 text-center text-slate-500 dark:text-slate-400 text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-cyan-600 dark:text-cyan-400" />
              Loading physical verification records...
            </div>
          ) : activeTab === "verifications" ? (
            filteredVerifications.length === 0 ? (
              <div className="py-20 text-center text-slate-500 text-xs">
                No physical verification sessions found.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Verification No</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Verified By</th>
                    <th className="py-3 px-4 text-center">Items</th>
                    <th className="py-3 px-4 text-center">Variances</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs text-slate-700 dark:text-slate-300">
                  {filteredVerifications.map((ver) => (
                    <tr key={ver.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">{ver.verificationNumber}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-200">{ver.location}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{ver.verifiedBy}</td>
                      <td className="py-3 px-4 text-center font-mono">{ver.totalItemsCount}</td>
                      <td className="py-3 px-4 text-center font-mono">
                        {ver.totalVarianceCount > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">{ver.totalVarianceCount}</span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4">{statusBadge(ver.status)}</td>
                      <td className="py-3 px-4 text-right text-slate-500 dark:text-slate-400 text-[11px]">
                        {new Date(ver.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedVerification(ver)}
                          className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded text-xs font-medium transition-colors border border-slate-300 dark:border-slate-700"
                        >
                          View Session
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            filteredAdjustments.length === 0 ? (
              <div className="py-20 text-center text-slate-500 text-xs">
                No stock adjustments found.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Adjustment No</th>
                    <th className="py-3 px-4">Material Name</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4 text-right">System Qty</th>
                    <th className="py-3 px-4 text-right">Physical Qty</th>
                    <th className="py-3 px-4 text-center">Adjustment Qty</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs text-slate-700 dark:text-slate-300">
                  {filteredAdjustments.map((adj) => {
                    const isShortage = adj.adjustmentQty < 0;
                    return (
                      <tr key={adj.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">{adj.adjustmentNumber}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-200">
                          {adj.item?.itemName}
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono">
                            <span className="text-slate-400 dark:text-slate-500">{adj.item?.itemCode}</span>
                            {adj.item?.materialRegisterSerialNo ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">Reg Sr: {adj.item.materialRegisterSerialNo}</span>
                            ) : (
                              <span className="text-amber-500/70 italic">Missing Reg. Sr. No.</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{adj.location}</td>
                        <td className="py-3 px-4 text-right font-mono text-slate-500 dark:text-slate-400">{adj.systemQty} {adj.item?.unit}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">{adj.physicalQty} {adj.item?.unit}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold">
                          <span className={isShortage ? "text-red-600 dark:text-red-400" : "text-cyan-600 dark:text-cyan-300"}>
                            {adj.adjustmentQty > 0 ? `+${adj.adjustmentQty}` : adj.adjustmentQty} {adj.item?.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4">{statusBadge(adj.status)}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setSelectedAdjustment(adj)}
                            className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded text-xs font-medium transition-colors border border-slate-300 dark:border-slate-700"
                          >
                            Inspect Document
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>
      </div>

      {/* Modals */}
      <CreateVerificationModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={fetchData}
      />

      <VerificationDetailModal
        verification={selectedVerification}
        userRole={userRole}
        userName={userName}
        isOpen={Boolean(selectedVerification)}
        onClose={() => setSelectedVerification(null)}
        onRefresh={fetchData}
      />

      <AdjustmentDetailModal
        adjustment={selectedAdjustment}
        userRole={userRole}
        userName={userName}
        isOpen={Boolean(selectedAdjustment)}
        onClose={() => setSelectedAdjustment(null)}
        onRefresh={fetchData}
      />
    </AppShell>
  );
}
