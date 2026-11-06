"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import MotionCard from "@/components/ui/MotionCard";
import PageTransition from "@/components/ui/PageTransition";
import CreateRequestModal from "@/components/requests/CreateRequestModal";
import RequestDetailModal from "@/components/requests/RequestDetailModal";
import {
  FileText,
  Plus,
  Clock,
  CheckCircle2,
  PackageCheck,
  Search,
  Filter,
  RefreshCw,
  Building,
  MapPin,
  AlertCircle,
  Eye,
  Download,
} from "lucide-react";
import { formatSerialForExcel } from "@/lib/utils/exportUtils";

export default function RequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userSession, setUserSession] = useState<any>(null);

  // Filters & Modals
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const fetchSessionAndRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessRes, reqRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/requests"),
      ]);

      const sessJson = await sessRes.json();
      const reqJson = await reqRes.json();

      if (sessJson.success) {
        setUserSession(sessJson.data);
      }

      if (reqJson.success) {
        setRequests(reqJson.data || []);
      } else {
        throw new Error(reqJson.error || "Failed to fetch material requests");
      }
    } catch (err: any) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessionAndRequests();
  }, []);

  // Filtered requests
  const filteredRequests = requests.filter((req) => {
    const matchesSearch =
      req.requestNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (req.requester?.name && req.requester.name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === "ALL" || req.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleExportCSV = async () => {
    try {
      const Papa = (await import("papaparse")).default;
      const rows: any[] = [];
      filteredRequests.forEach((req) => {
        if (req.items && req.items.length > 0) {
          req.items.forEach((line: any) => {
            rows.push({
              "Request Number": req.requestNumber,
              "Material Register Serial Number": formatSerialForExcel(line.item?.materialRegisterSerialNo),
              "Item Code": line.item?.itemCode || "",
              "Item Name": line.item?.itemName || "",
              "Requested Qty": line.requestedQty,
              "Approved Qty": line.approvedQty ?? "—",
              "Issued Qty": line.issuedQty ?? 0,
              "Unit": line.item?.unit || "",
              "Department": req.department,
              "Location": req.location,
              "Priority": req.priority,
              "Status": req.status,
              "Requester": req.requester?.name || req.requesterId || "",
              "Created Date": new Date(req.createdAt).toISOString().slice(0, 10),
            });
          });
        } else {
          rows.push({
            "Request Number": req.requestNumber,
            "Material Register Serial Number": "",
            "Item Code": "",
            "Item Name": "",
            "Requested Qty": "",
            "Approved Qty": "",
            "Issued Qty": "",
            "Unit": "",
            "Department": req.department,
            "Location": req.location,
            "Priority": req.priority,
            "Status": req.status,
            "Requester": req.requester?.name || req.requesterId || "",
            "Created Date": new Date(req.createdAt).toISOString().slice(0, 10),
          });
        }
      });
      const csv = Papa.unparse(rows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `NML_Material_Requests_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
    }
  };

  // Calculate KPIs
  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === "PENDING" || r.status === "SUBMITTED").length;
  const approvedCount = requests.filter((r) => r.status === "APPROVED" || r.status === "PARTIALLY_ISSUED").length;
  const issuedCount = requests.filter((r) => r.status === "ISSUED").length;

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "URGENT":
        return <span className="px-2 py-0.5 text-[10px] font-extrabold bg-red-500/20 text-red-300 border border-red-500/30 rounded">URGENT</span>;
      case "HIGH":
        return <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">HIGH</span>;
      case "LOW":
        return <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-700 text-slate-300 rounded">LOW</span>;
      default:
        return <span className="px-2 py-0.5 text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded">MEDIUM</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
      case "SUBMITTED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">PENDING</span>;
      case "APPROVED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full">APPROVED</span>;
      case "PARTIALLY_ISSUED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-full">PARTIAL ISSUE</span>;
      case "ISSUED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full">ISSUED</span>;
      case "REJECTED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-red-500/20 text-red-300 border border-red-500/30 rounded-full">REJECTED</span>;
      default:
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-300 rounded-full">{status}</span>;
    }
  };

  return (
    <AppShell userSession={userSession}>
      <PageTransition>
        <div className="space-y-6">
          {/* Top Command Center Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl transition-colors">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  Material Requisition Command Center
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                PSU Industrial Electrical Store Requisitions • Approvals • Store Issue Engine
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchSessionAndRequests}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                title="Refresh Requisitions"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                onClick={handleExportCSV}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 shadow-2xs"
                title="Export Requests CSV"
              >
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Export Requests CSV</span>
              </button>

              {userSession?.role !== "VIEWER" && (
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-2 shadow-lg shadow-cyan-950/20 dark:shadow-cyan-950/50"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Requisition</span>
                </button>
              )}
            </div>
          </div>

          {/* Motion KPI Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Requests</span>
                <div className="p-2 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-600 dark:text-cyan-400">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{totalCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">All requisition entries</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending Approval</span>
                <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-600 dark:text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">{pendingCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Awaiting Manager Review</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Ready for Issue</span>
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{approvedCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Approved & Actionable</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fully Issued</span>
                <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded-lg text-blue-600 dark:text-blue-400">
                  <PackageCheck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">{issuedCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Completed Requisitions</span>
              </div>
            </MotionCard>
          </div>

          {/* Search Controls & Status Filter Pills */}
          <div className="p-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3 backdrop-blur-md shadow-sm dark:shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Request # (REQ-2026...), Requester, Department, Location..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Status Filter Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "PENDING", "APPROVED", "PARTIALLY_ISSUED", "ISSUED", "REJECTED"].map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors border ${
                      statusFilter === status
                        ? "bg-cyan-600/15 dark:bg-cyan-600/30 text-cyan-700 dark:text-cyan-300 border-cyan-500"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    {status.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Requisitions Data Table */}
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden backdrop-blur-md shadow-sm dark:shadow-2xl">
            {error && (
              <div className="p-4 bg-red-500/10 border-b border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400 space-y-3">
                <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-medium">Fetching material requisitions...</p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <FileText className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-800 dark:text-slate-300">No Requisitions Found</p>
                <p className="text-xs text-slate-500">
                  No material requests match your filter parameters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-4">Requisition #</th>
                      <th className="p-4">Requester</th>
                      <th className="p-4">Department & Location</th>
                      <th className="p-4">Items Count</th>
                      <th className="p-4">Priority</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Requested Date</th>
                      <th className="p-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {filteredRequests.map((req) => (
                      <tr
                        key={req.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        onClick={() => setSelectedRequestId(req.id)}
                      >
                        <td className="p-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">{req.requestNumber}</td>
                        <td className="p-4">
                          <span className="font-bold text-slate-800 dark:text-slate-100 block">{req.requester?.name || "System User"}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{req.requester?.employeeId}</span>
                        </td>
                        <td className="p-4">
                          <span className="text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1">
                            <Building className="w-3 h-3 text-cyan-600 dark:text-cyan-500" /> {req.department}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-cyan-600" /> {req.location}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-slate-700 dark:text-slate-200">{req.items?.length || 0} line items</td>
                        <td className="p-4">{getPriorityBadge(req.priority)}</td>
                        <td className="p-4">{getStatusBadge(req.status)}</td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">
                          {new Date(req.createdAt).toLocaleDateString()}{" "}
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            {new Date(req.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRequestId(req.id);
                            }}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 font-bold rounded-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1 ml-auto text-[11px]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View / Process</span>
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

        {/* Create Requisition Modal */}
        <CreateRequestModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={fetchSessionAndRequests}
          userDepartment={userSession?.department}
        />

        {/* Requisition Detail & Lifecycle Actions Modal */}
        <RequestDetailModal
          requestId={selectedRequestId}
          isOpen={!!selectedRequestId}
          onClose={() => setSelectedRequestId(null)}
          onSuccess={fetchSessionAndRequests}
          userRole={userSession?.role}
          userId={userSession?.userId}
        />
      </PageTransition>
    </AppShell>
  );
}
