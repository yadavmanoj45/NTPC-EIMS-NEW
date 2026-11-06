"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  Truck,
  PackageCheck,
  AlertTriangle,
  MapPin,
  Calendar,
  UserCheck,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

interface Props {
  transferId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userRole?: string;
  userName?: string;
}

export default function TransferDetailModal({
  transferId,
  isOpen,
  onClose,
  onSuccess,
  userRole = "VIEWER",
  userName,
}: Props) {
  const [transferData, setTransferData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tab mode: "VIEW" | "APPROVE" | "REJECT" | "DISPATCH" | "RECEIVE"
  const [activeTab, setActiveTab] = useState<"VIEW" | "APPROVE" | "REJECT" | "DISPATCH" | "RECEIVE">("VIEW");

  // Form states
  const [rejectionReason, setRejectionReason] = useState("");
  const [dispatchQtyMap, setDispatchQtyMap] = useState<Record<string, number>>({});
  const [receiveQtyMap, setReceiveQtyMap] = useState<Record<string, number>>({});
  const [actionRemarks, setActionRemarks] = useState("");

  const isApprover = userRole === "ADMIN" || userRole === "STORE_MANAGER";
  const isOperator = userRole === "STORE_OPERATOR" || isApprover;

  useEffect(() => {
    if (!isOpen || !transferId) return;

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      setActiveTab("VIEW");
      try {
        const res = await fetch(`/api/transfers/${transferId}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to load transfer detail");
        }

        const data = json.data;
        setTransferData(data);

        const disMap: Record<string, number> = {};
        const recMap: Record<string, number> = {};

        data.items.forEach((item: any) => {
          disMap[item.id] = item.quantity;
          recMap[item.id] = item.dispatchedQty || item.quantity;
        });

        setDispatchQtyMap(disMap);
        setReceiveQtyMap(recMap);
      } catch (err: any) {
        setError(err.message || "An error occurred");
      } finally {
        setLoading(false);
      }
    }

    fetchDetail();
  }, [isOpen, transferId]);

  if (!isOpen || !transferId) return null;

  const isPending = transferData?.status === "PENDING";
  const isApproved = transferData?.status === "APPROVED";
  const isInTransit = transferData?.status === "IN_TRANSIT";
  const isSelfRequest = transferData?.requestedBy === userName;

  // Handle Approval
  const handleApprove = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/transfers/${transferId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to approve transfer");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to approve transfer");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Rejection
  const handleReject = async () => {
    setError(null);
    if (!rejectionReason.trim()) {
      setError("Rejection reason is mandatory.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/transfers/${transferId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REJECT", rejectionReason: rejectionReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to reject transfer");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to reject transfer");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Dispatch
  const handleExecuteDispatch = async () => {
    setError(null);
    const dispatchItems = Object.entries(dispatchQtyMap)
      .map(([transferItemId, dispatchQty]) => ({ transferItemId, dispatchQty }))
      .filter((e) => e.dispatchQty > 0);

    if (dispatchItems.length === 0) {
      setError("Must specify a positive dispatch quantity for at least one item.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/transfers/${transferId}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dispatchItems, remarks: actionRemarks }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to dispatch transfer");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to dispatch transfer");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Receive
  const handleExecuteReceive = async () => {
    setError(null);
    const receiveItems = Object.entries(receiveQtyMap)
      .map(([transferItemId, receiveQty]) => ({ transferItemId, receiveQty }))
      .filter((e) => e.receiveQty > 0);

    if (receiveItems.length === 0) {
      setError("Must specify a positive received quantity for at least one item.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/transfers/${transferId}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiveItems, remarks: actionRemarks }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to receive transfer");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to receive transfer");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <span className="px-2.5 py-1 text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">PENDING APPROVAL</span>;
      case "APPROVED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full font-bold">APPROVED (READY FOR DISPATCH)</span>;
      case "IN_TRANSIT":
        return <span className="px-2.5 py-1 text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-full font-bold animate-pulse">IN TRANSIT</span>;
      case "RECEIVED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full font-bold">RECEIVED & COMPLETED</span>;
      case "REJECTED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/30 rounded-full font-bold">REJECTED</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-bold bg-slate-700 text-slate-300 rounded-full">{status}</span>;
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-purple-400">
                  {transferData?.transferNumber || "Transfer"}
                </span>
                {transferData && getStatusBadge(transferData.status)}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Material Transfer Authorization • Dispatch • Receipt Lifecycle
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs font-medium">Loading transfer detail...</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Transfer Meta Box */}
            {transferData && (
              <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                    <span className="text-emerald-400 flex items-center gap-1">
                      <MapPin className="w-4 h-4 text-emerald-400" /> {transferData.sourceLocation}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-500" />
                    <span className="text-cyan-400 flex items-center gap-1">
                      <MapPin className="w-4 h-4 text-cyan-400" /> {transferData.destinationLocation}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-400 font-mono">
                    Requested by: <strong>{transferData.requestedBy}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-400">
                  <div>
                    <span className="block font-medium text-slate-500">Approved By</span>
                    <span className="font-semibold text-slate-200">{transferData.approvedBy || "—"}</span>
                  </div>
                  <div>
                    <span className="block font-medium text-slate-500">Dispatched By</span>
                    <span className="font-semibold text-slate-200">{transferData.dispatchedBy || "—"}</span>
                  </div>
                  <div>
                    <span className="block font-medium text-slate-500">Received By</span>
                    <span className="font-semibold text-slate-200">{transferData.receivedBy || "—"}</span>
                  </div>
                  <div>
                    <span className="block font-medium text-slate-500">Creation Date</span>
                    <span className="font-semibold text-slate-200">
                      {new Date(transferData.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <button
                onClick={() => setActiveTab("VIEW")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === "VIEW" ? "bg-slate-800 text-purple-400 border border-slate-700" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Transfer Items
              </button>

              {isPending && isApprover && !isSelfRequest && (
                <>
                  <button
                    onClick={() => setActiveTab("APPROVE")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeTab === "APPROVE" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "text-emerald-400 hover:bg-emerald-500/10"
                    }`}
                  >
                    Approve Transfer
                  </button>

                  <button
                    onClick={() => setActiveTab("REJECT")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeTab === "REJECT" ? "bg-red-500/20 text-red-300 border border-red-500/40" : "text-red-400 hover:bg-red-500/10"
                    }`}
                  >
                    Reject Transfer
                  </button>
                </>
              )}

              {isApproved && isOperator && (
                <button
                  onClick={() => setActiveTab("DISPATCH")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === "DISPATCH" ? "bg-purple-500/20 text-purple-300 border border-purple-500/40" : "text-purple-400 hover:bg-purple-500/10"
                  }`}
                >
                  Dispatch Material (Source Out)
                </button>
              )}

              {isInTransit && isOperator && (
                <button
                  onClick={() => setActiveTab("RECEIVE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === "RECEIVE" ? "bg-blue-500/20 text-blue-300 border border-blue-500/40" : "text-blue-400 hover:bg-blue-500/10"
                  }`}
                >
                  Receive Material (Destination Arrival)
                </button>
              )}
            </div>

            {/* VIEW TAB */}
            {activeTab === "VIEW" && transferData && (
              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="p-3">Item Code</th>
                      <th className="p-3">Material Register Serial Number</th>
                      <th className="p-3">Material Description</th>
                      <th className="p-3 text-right">Requested Qty</th>
                      <th className="p-3 text-right">Dispatched Qty</th>
                      <th className="p-3 text-right">Received Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {transferData.items.map((line: any) => (
                      <tr key={line.id} className="hover:bg-slate-800/30">
                        <td className="p-3 font-mono font-bold text-purple-400">{line.item?.itemCode}</td>
                        <td className="p-3 font-mono font-bold text-slate-200">
                          {line.item?.materialRegisterSerialNo ? (
                            <span className="bg-slate-800 text-purple-300 border border-slate-700 px-1.5 py-0.5 rounded text-[11px]">
                              {line.item.materialRegisterSerialNo}
                            </span>
                          ) : (
                            <span className="text-slate-500 italic text-[11px]">—</span>
                          )}
                        </td>
                        <td className="p-3 font-medium text-slate-100">{line.item?.itemName}</td>
                        <td className="p-3 text-right font-bold text-slate-200">
                          {line.quantity} <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>
                        </td>
                        <td className="p-3 text-right font-bold text-amber-400">
                          {line.dispatchedQty}{" "}
                          <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>
                        </td>
                        <td className="p-3 text-right font-bold text-emerald-400">
                          {line.receivedQty}{" "}
                          <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* DISPATCH TAB */}
            {activeTab === "DISPATCH" && transferData && (
              <div className="space-y-4 p-4 bg-slate-800/30 border border-slate-700/60 rounded-xl">
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-2">
                  <Truck className="w-4 h-4" /> Execute Transfer Dispatch
                </h3>
                <p className="text-xs text-slate-400">
                  Stock will be deducted from <strong>{transferData.sourceLocation}</strong> and marked as IN TRANSIT.
                </p>

                <div className="space-y-3">
                  {transferData.items.map((line: any) => (
                    <div key={line.id} className="p-3 bg-slate-800 border border-slate-700 rounded-lg flex items-center justify-between gap-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-purple-400 mr-2">[{line.item?.itemCode}]</span>
                        <span className="font-bold text-slate-100">{line.item?.itemName}</span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Requested: <strong>{line.quantity} {line.item?.unit}</strong> • Available Source Stock: <strong>{line.item?.quantity} {line.item?.unit}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-slate-400 font-medium">Dispatch Qty:</label>
                        <input
                          type="number"
                          min="0"
                          max={Math.min(line.quantity, line.item?.quantity || 0)}
                          step="any"
                          value={dispatchQtyMap[line.id] ?? line.quantity}
                          onChange={(e) =>
                            setDispatchQtyMap({ ...dispatchQtyMap, [line.id]: parseFloat(e.target.value) || 0 })
                          }
                          className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-purple-400 font-bold focus:border-purple-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleExecuteDispatch}
                    disabled={submitting}
                    className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-lg transition-colors shadow-lg shadow-purple-950/50 flex items-center gap-2"
                  >
                    {submitting ? "Dispatching..." : "Confirm & Dispatch Material"}
                  </button>
                </div>
              </div>
            )}

            {/* RECEIVE TAB */}
            {activeTab === "RECEIVE" && transferData && (
              <div className="space-y-4 p-4 bg-slate-800/30 border border-slate-700/60 rounded-xl">
                <h3 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-2">
                  <PackageCheck className="w-4 h-4" /> Confirm Transfer Arrival at Destination
                </h3>
                <p className="text-xs text-slate-400">
                  Stock will be credited to <strong>{transferData.destinationLocation}</strong> with physical stock conservation.
                </p>

                <div className="space-y-3">
                  {transferData.items.map((line: any) => (
                    <div key={line.id} className="p-3 bg-slate-800 border border-slate-700 rounded-lg flex items-center justify-between gap-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-purple-400 mr-2">[{line.item?.itemCode}]</span>
                        <span className="font-bold text-slate-100">{line.item?.itemName}</span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Dispatched Qty: <strong>{line.dispatchedQty} {line.item?.unit}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-slate-400 font-medium">Received Qty:</label>
                        <input
                          type="number"
                          min="0"
                          max={line.dispatchedQty}
                          step="any"
                          value={receiveQtyMap[line.id] ?? line.dispatchedQty}
                          onChange={(e) =>
                            setReceiveQtyMap({ ...receiveQtyMap, [line.id]: parseFloat(e.target.value) || 0 })
                          }
                          className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-blue-400 font-bold focus:border-blue-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleExecuteReceive}
                    disabled={submitting}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg transition-colors shadow-lg shadow-blue-950/50 flex items-center gap-2"
                  >
                    {submitting ? "Receiving..." : "Confirm & Complete Material Receipt"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
