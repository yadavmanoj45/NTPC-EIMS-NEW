"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import MotionCard from "@/components/ui/MotionCard";
import PageTransition from "@/components/ui/PageTransition";
import CreateTransferModal from "@/components/transfers/CreateTransferModal";
import TransferDetailModal from "@/components/transfers/TransferDetailModal";
import {
  ArrowRightLeft,
  Plus,
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
  Search,
  RefreshCw,
  MapPin,
  ArrowRight,
  AlertCircle,
  Eye,
  Download,
} from "lucide-react";
import { formatSerialForExcel } from "@/lib/utils/exportUtils";

export default function TransfersPage() {
  const [transfers, setTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userSession, setUserSession] = useState<any>(null);

  // Filters & Modals
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);

  const fetchSessionAndTransfers = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessRes, trfRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/transfers"),
      ]);

      const sessJson = await sessRes.json();
      const trfJson = await trfRes.json();

      if (sessJson.success) {
        setUserSession(sessJson.data);
      }

      if (trfJson.success) {
        setTransfers(trfJson.data || []);
      } else {
        throw new Error(trfJson.error || "Failed to fetch transfers");
      }
    } catch (err: any) {
      setError(err.message || "Failed to load transfers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessionAndTransfers();
  }, []);

  // Filtered transfers
  const filteredTransfers = transfers.filter((trf) => {
    const matchesSearch =
      trf.transferNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      trf.sourceLocation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      trf.destinationLocation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      trf.requestedBy.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "ALL" || trf.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleExportCSV = async () => {
    try {
      const Papa = (await import("papaparse")).default;
      const rows: any[] = [];
      filteredTransfers.forEach((trf) => {
        if (trf.items && trf.items.length > 0) {
          trf.items.forEach((line: any) => {
            rows.push({
              "Transfer Number": trf.transferNumber,
              "Material Register Serial Number": formatSerialForExcel(line.item?.materialRegisterSerialNo),
              "Item Code": line.item?.itemCode || "",
              "Item Name": line.item?.itemName || "",
              "Transfer Quantity": line.quantity,
              "Dispatched Quantity": line.dispatchedQty ?? "—",
              "Received Quantity": line.receivedQty ?? "—",
              "Unit": line.item?.unit || "",
              "Source Location": trf.sourceLocation,
              "Destination Location": trf.destinationLocation,
              "Status": trf.status,
              "Requested By": trf.requestedBy,
              "Created Date": new Date(trf.createdAt).toISOString().slice(0, 10),
            });
          });
        } else {
          rows.push({
            "Transfer Number": trf.transferNumber,
            "Material Register Serial Number": "",
            "Item Code": "",
            "Item Name": "",
            "Transfer Quantity": "",
            "Dispatched Quantity": "",
            "Received Quantity": "",
            "Unit": "",
            "Source Location": trf.sourceLocation,
            "Destination Location": trf.destinationLocation,
            "Status": trf.status,
            "Requested By": trf.requestedBy,
            "Created Date": new Date(trf.createdAt).toISOString().slice(0, 10),
          });
        }
      });
      const csv = Papa.unparse(rows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `NML_Material_Transfers_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
    }
  };

  // Calculate KPIs
  const totalCount = transfers.length;
  const pendingCount = transfers.filter((t) => t.status === "PENDING").length;
  const inTransitCount = transfers.filter((t) => t.status === "IN_TRANSIT").length;
  const completedCount = transfers.filter((t) => t.status === "RECEIVED").length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">PENDING</span>;
      case "APPROVED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full">APPROVED</span>;
      case "IN_TRANSIT":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-full animate-pulse">IN TRANSIT</span>;
      case "RECEIVED":
        return <span className="px-2.5 py-1 text-[11px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full">RECEIVED</span>;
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
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl transition-colors">
            <div>
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                  Material Movement & Substation Transfer Command Center
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Substation Inventory Relocation • Dispatch • Destination Arrival Engine
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchSessionAndTransfers}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                title="Refresh Transfers"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                onClick={handleExportCSV}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 shadow-2xs"
                title="Export Transfers CSV"
              >
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Export Transfers CSV</span>
              </button>

              {userSession?.role !== "VIEWER" && (
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-2 shadow-lg shadow-purple-950/20 dark:shadow-purple-950/50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Initiate Transfer</span>
                </button>
              )}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Transfers</span>
                <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-600 dark:text-purple-400">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{totalCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">All movement records</span>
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
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">In Transit</span>
                <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-600 dark:text-purple-400">
                  <Truck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-purple-600 dark:text-purple-400">{inTransitCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Currently En-Route</span>
              </div>
            </MotionCard>

            <MotionCard className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl backdrop-blur-md shadow-sm dark:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Completed</span>
                <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded-lg text-blue-600 dark:text-blue-400">
                  <PackageCheck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">{completedCount}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">Received at Destination</span>
              </div>
            </MotionCard>
          </div>

          {/* Controls & Filter Pills */}
          <div className="p-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3 backdrop-blur-md shadow-sm dark:shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Transfer # (TRF-2026...), Source, Destination, Requester..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Status Filter Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "PENDING", "APPROVED", "IN_TRANSIT", "RECEIVED", "REJECTED"].map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors border ${
                      statusFilter === status
                        ? "bg-purple-600/15 dark:bg-purple-600/30 text-purple-700 dark:text-purple-300 border-purple-500"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    {status.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Transfers Data Table */}
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden backdrop-blur-md shadow-sm dark:shadow-2xl">
            {error && (
              <div className="p-4 bg-red-500/10 border-b border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400 space-y-3">
                <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-medium">Fetching material transfers...</p>
              </div>
            ) : filteredTransfers.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <ArrowRightLeft className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-800 dark:text-slate-300">No Transfers Found</p>
                <p className="text-xs text-slate-500">
                  No material transfer requests match your filter parameters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-4">Transfer #</th>
                      <th className="p-4">Movement Route (Origin → Destination)</th>
                      <th className="p-4">Items Count</th>
                      <th className="p-4">Requested By</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Date</th>
                      <th className="p-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                    {filteredTransfers.map((trf) => (
                      <tr
                        key={trf.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        onClick={() => setSelectedTransferId(trf.id)}
                      >
                        <td className="p-4 font-mono font-bold text-purple-600 dark:text-purple-400">{trf.transferNumber}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                            <span className="text-emerald-600 dark:text-emerald-400">{trf.sourceLocation}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                            <span className="text-cyan-600 dark:text-cyan-400">{trf.destinationLocation}</span>
                          </div>
                        </td>
                        <td className="p-4 font-bold text-slate-700 dark:text-slate-200">{trf.items?.length || 0} items</td>
                        <td className="p-4 font-semibold text-slate-800 dark:text-slate-200">{trf.requestedBy}</td>
                        <td className="p-4">{getStatusBadge(trf.status)}</td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">
                          {new Date(trf.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTransferId(trf.id);
                            }}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-bold rounded-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1 ml-auto text-[11px]"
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

        {/* Create Transfer Modal */}
        <CreateTransferModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={fetchSessionAndTransfers}
        />

        {/* Transfer Detail & Action Modal */}
        <TransferDetailModal
          transferId={selectedTransferId}
          isOpen={!!selectedTransferId}
          onClose={() => setSelectedTransferId(null)}
          onSuccess={fetchSessionAndTransfers}
          userRole={userSession?.role}
          userName={userSession?.name}
        />
      </PageTransition>
    </AppShell>
  );
}
