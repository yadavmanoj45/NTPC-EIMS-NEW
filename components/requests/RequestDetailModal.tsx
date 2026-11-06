"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  PackageCheck,
  AlertTriangle,
  UserCheck,
  Calendar,
  MapPin,
  Building,
  FileText,
  ShieldAlert,
} from "lucide-react";

interface Props {
  requestId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userRole?: string;
  userId?: string;
}

export default function RequestDetailModal({
  requestId,
  isOpen,
  onClose,
  onSuccess,
  userRole = "VIEWER",
  userId,
}: Props) {
  const [requestData, setRequestData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tab mode in Modal: "VIEW" | "APPROVE" | "REJECT" | "ISSUE"
  const [activeTab, setActiveTab] = useState<"VIEW" | "APPROVE" | "REJECT" | "ISSUE">("VIEW");

  // Form states
  const [rejectionReason, setRejectionReason] = useState("");
  const [approvedQtyMap, setApprovedQtyMap] = useState<Record<string, number>>({});
  const [issueQtyMap, setIssueQtyMap] = useState<Record<string, number>>({});
  const [issueRemarks, setIssueRemarks] = useState("");

  const isApprover = userRole === "ADMIN" || userRole === "STORE_MANAGER";
  const isOperator = userRole === "STORE_OPERATOR" || isApprover;

  useEffect(() => {
    if (!isOpen || !requestId) return;

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      setActiveTab("VIEW");
      try {
        const res = await fetch(`/api/requests/${requestId}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to load request detail");
        }

        const data = json.data;
        setRequestData(data);

        // Initialize approval and issue quantity maps
        const appMap: Record<string, number> = {};
        const issMap: Record<string, number> = {};

        data.items.forEach((item: any) => {
          appMap[item.id] = item.approvedQty ?? item.requestedQty;
          const targetCap = item.approvedQty ?? item.requestedQty;
          const remaining = targetCap - item.issuedQty;
          issMap[item.id] = remaining > 0 ? remaining : 0;
        });

        setApprovedQtyMap(appMap);
        setIssueQtyMap(issMap);
      } catch (err: any) {
        setError(err.message || "An error occurred");
      } finally {
        setLoading(false);
      }
    }

    fetchDetail();
  }, [isOpen, requestId]);

  if (!isOpen || !requestId) return null;

  const isSelfRequest = requestData?.requesterId === userId;
  const isPending = requestData?.status === "PENDING" || requestData?.status === "SUBMITTED";
  const isApprovedOrPartial = requestData?.status === "APPROVED" || requestData?.status === "PARTIALLY_ISSUED";

  // Handle Approval Submission
  const handleApprove = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const approvedItems = Object.entries(approvedQtyMap).map(([id, qty]) => ({
        id,
        approvedQty: qty,
      }));

      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE",
          approvedItems,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to approve request");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to approve request");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Rejection Submission
  const handleReject = async () => {
    setError(null);
    if (!rejectionReason.trim()) {
      setError("Rejection reason is mandatory.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REJECT",
          rejectionReason: rejectionReason.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to reject request");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to reject request");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Material Issue Submission
  const handleExecuteIssue = async () => {
    setError(null);
    const issueEntries = Object.entries(issueQtyMap)
      .map(([reqItemId, issueQty]) => ({
        reqItemId,
        issueQty,
      }))
      .filter((e) => e.issueQty > 0);

    if (issueEntries.length === 0) {
      setError("Must specify a positive issue quantity for at least one item.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/requests/${requestId}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueItems: issueEntries,
          remarks: issueRemarks,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to execute material issue");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to execute material issue");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
      case "SUBMITTED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">PENDING APPROVAL</span>;
      case "APPROVED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full">APPROVED (READY FOR ISSUE)</span>;
      case "PARTIALLY_ISSUED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-full">PARTIALLY ISSUED</span>;
      case "ISSUED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full">FULLY ISSUED</span>;
      case "REJECTED":
        return <span className="px-2.5 py-1 text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/30 rounded-full">REJECTED</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-bold bg-slate-700 text-slate-300 rounded-full">{status}</span>;
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl text-slate-100 overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-cyan-400">
                  {requestData?.requestNumber || "Requisition"}
                </span>
                {requestData && getStatusBadge(requestData.status)}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Substation Material Requisition Detail & Lifecycle Actions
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

        {/* Modal Content */}
        {loading ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs font-medium">Loading requisition details...</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Requisition Meta Information Grid */}
            {requestData && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-800/40 border border-slate-700/60 rounded-xl text-xs">
                <div>
                  <span className="text-slate-400 block font-medium flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-cyan-400" /> Requester
                  </span>
                  <span className="font-bold text-slate-100 mt-0.5 block">
                    {requestData.requester?.name || "System User"}
                  </span>
                  <span className="text-[10px] text-slate-400">{requestData.requester?.employeeId}</span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-cyan-400" /> Department
                  </span>
                  <span className="font-semibold text-slate-200 mt-0.5 block">{requestData.department}</span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Substation Location
                  </span>
                  <span className="font-semibold text-slate-200 mt-0.5 block">{requestData.location}</span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-cyan-400" /> Requested Date
                  </span>
                  <span className="font-semibold text-slate-200 mt-0.5 block">
                    {new Date(requestData.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            )}

            {/* Rejection alert banner if rejected */}
            {requestData?.status === "REJECTED" && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-300">
                <span className="font-bold block text-red-400">Requisition Rejected:</span>
                <p className="mt-0.5 text-slate-300">{requestData.rejectionReason}</p>
                <span className="text-[10px] text-slate-400 block mt-1">Reviewed by: {requestData.approvedBy || "Store Manager"}</span>
              </div>
            )}

            {/* Self approval warning banner if self request */}
            {isPending && isSelfRequest && isApprover && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs text-amber-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>
                  <strong>Self-Approval Restriction:</strong> You are the author of this requisition. Under PSU compliance guidelines, an independent Store Manager or Admin must review and approve it.
                </span>
              </div>
            )}

            {/* Action Selection Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <button
                onClick={() => setActiveTab("VIEW")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === "VIEW" ? "bg-slate-800 text-cyan-400 border border-slate-700" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Requisition Items
              </button>

              {isPending && isApprover && !isSelfRequest && (
                <>
                  <button
                    onClick={() => setActiveTab("APPROVE")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeTab === "APPROVE" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "text-emerald-400 hover:bg-emerald-500/10"
                    }`}
                  >
                    Approve Requisition
                  </button>

                  <button
                    onClick={() => setActiveTab("REJECT")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeTab === "REJECT" ? "bg-red-500/20 text-red-300 border border-red-500/40" : "text-red-400 hover:bg-red-500/10"
                    }`}
                  >
                    Reject Requisition
                  </button>
                </>
              )}

              {isApprovedOrPartial && isOperator && (
                <button
                  onClick={() => setActiveTab("ISSUE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === "ISSUE" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-cyan-400 hover:bg-cyan-500/10"
                  }`}
                >
                  Issue Material (Store OUT)
                </button>
              )}
            </div>

            {/* VIEW TAB / ITEMS TABLE */}
            {activeTab === "VIEW" && requestData && (
              <div className="space-y-3">
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-800">
                      <tr>
                        <th className="p-3">Item Code</th>
                        <th className="p-3">Material Register Serial Number</th>
                        <th className="p-3">Material Description</th>
                        <th className="p-3 text-right">Requested Qty</th>
                        <th className="p-3 text-right">Approved Qty</th>
                        <th className="p-3 text-right">Issued Qty</th>
                        <th className="p-3 text-right">Store Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {requestData.items.map((line: any) => {
                        const storeQty = line.item?.quantity ?? 0;
                        const appQty = line.approvedQty ?? line.requestedQty;
                        const isStockDeficit = storeQty < (appQty - line.issuedQty);

                        return (
                          <tr key={line.id} className="hover:bg-slate-800/30">
                            <td className="p-3 font-mono font-bold text-cyan-400">{line.item?.itemCode}</td>
                            <td className="p-3 font-mono font-bold text-slate-200">
                              {line.item?.materialRegisterSerialNo ? (
                                <span className="bg-slate-800 text-cyan-300 border border-slate-700 px-1.5 py-0.5 rounded text-[11px]">
                                  {line.item.materialRegisterSerialNo}
                                </span>
                              ) : (
                                <span className="text-slate-500 italic text-[11px]">—</span>
                              )}
                            </td>
                            <td className="p-3 font-medium text-slate-100">{line.item?.itemName}</td>
                            <td className="p-3 text-right font-bold text-slate-200">
                              {line.requestedQty} <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>
                            </td>
                            <td className="p-3 text-right font-bold text-emerald-400">
                              {line.approvedQty != null ? line.approvedQty : "—"}{" "}
                              {line.approvedQty != null && <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>}
                            </td>
                            <td className="p-3 text-right font-bold text-cyan-400">
                              {line.issuedQty} <span className="text-[10px] font-normal text-slate-400">{line.item?.unit}</span>
                            </td>
                            <td className="p-3 text-right font-bold">
                              <span className={isStockDeficit ? "text-amber-400" : "text-slate-300"}>
                                {storeQty} {line.item?.unit}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* APPROVE TAB */}
            {activeTab === "APPROVE" && requestData && (
              <div className="space-y-4 p-4 bg-slate-800/30 border border-slate-700/60 rounded-xl">
                <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Specify Approved Quantities
                </h3>
                <p className="text-xs text-slate-400">
                  You can adjust approved quantities before granting official store issue authorization.
                </p>

                <div className="space-y-3">
                  {requestData.items.map((line: any) => (
                    <div key={line.id} className="p-3 bg-slate-800 border border-slate-700 rounded-lg flex items-center justify-between gap-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-cyan-400 mr-2">[{line.item?.itemCode}]</span>
                        <span className="font-bold text-slate-100">{line.item?.itemName}</span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Requested: <strong>{line.requestedQty} {line.item?.unit}</strong> • Store Stock: <strong>{line.item?.quantity} {line.item?.unit}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-slate-400 font-medium">Approved ({line.item?.unit}):</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={approvedQtyMap[line.id] ?? line.requestedQty}
                          onChange={(e) =>
                            setApprovedQtyMap({ ...approvedQtyMap, [line.id]: parseFloat(e.target.value) || 0 })
                          }
                          className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-emerald-400 font-bold focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleApprove}
                    disabled={submitting}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors shadow-lg shadow-emerald-950/50 flex items-center gap-2"
                  >
                    {submitting ? "Approving..." : "Confirm & Approve Requisition"}
                  </button>
                </div>
              </div>
            )}

            {/* REJECT TAB */}
            {activeTab === "REJECT" && (
              <div className="space-y-4 p-4 bg-slate-800/30 border border-slate-700/60 rounded-xl">
                <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-2">
                  <XCircle className="w-4 h-4" /> Reject Material Requisition
                </h3>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Mandatory Rejection Reason <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Provide detailed compliance reason for rejecting this requisition..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-xs text-slate-100 focus:outline-none focus:border-red-500"
                    required
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleReject}
                    disabled={submitting || !rejectionReason.trim()}
                    className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg transition-colors disabled:opacity-50 shadow-lg shadow-red-950/50 flex items-center gap-2"
                  >
                    {submitting ? "Rejecting..." : "Confirm Rejection"}
                  </button>
                </div>
              </div>
            )}

            {/* ISSUE TAB */}
            {activeTab === "ISSUE" && requestData && (
              <div className="space-y-4 p-4 bg-slate-800/30 border border-slate-700/60 rounded-xl">
                <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                  <PackageCheck className="w-4 h-4" /> Execute Material Issue (Store OUT)
                </h3>
                <p className="text-xs text-slate-400">
                  Stock will be atomically deducted from physical inventory and logged in the Stock Ledger.
                </p>

                <div className="space-y-3">
                  {requestData.items.map((line: any) => {
                    const approvedCap = line.approvedQty ?? line.requestedQty;
                    const remainingToIssue = approvedCap - line.issuedQty;
                    const storeStock = line.item?.quantity ?? 0;

                    return (
                      <div key={line.id} className="p-3 bg-slate-800 border border-slate-700 rounded-lg flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div>
                          <span className="font-mono font-bold text-cyan-400 mr-2">[{line.item?.itemCode}]</span>
                          <span className="font-bold text-slate-100">{line.item?.itemName}</span>
                          <span className="text-[11px] text-slate-400 block mt-0.5">
                            Approved: <strong>{approvedCap} {line.item?.unit}</strong> • Issued So Far: <strong>{line.issuedQty} {line.item?.unit}</strong> • Store Stock: <strong className="text-emerald-400">{storeStock} {line.item?.unit}</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-slate-400 font-medium">Issue Now ({line.item?.unit}):</label>
                          <input
                            type="number"
                            min="0"
                            max={Math.min(remainingToIssue, storeStock)}
                            step="any"
                            value={issueQtyMap[line.id] ?? 0}
                            onChange={(e) =>
                              setIssueQtyMap({ ...issueQtyMap, [line.id]: parseFloat(e.target.value) || 0 })
                            }
                            className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-cyan-400 font-bold focus:border-cyan-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Gate Pass / Dispatch Remarks
                  </label>
                  <input
                    type="text"
                    value={issueRemarks}
                    onChange={(e) => setIssueRemarks(e.target.value)}
                    placeholder="e.g. Issued via Gate Pass #GP-8841 for Substation Maintenance Crew"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleExecuteIssue}
                    disabled={submitting}
                    className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg transition-colors shadow-lg shadow-cyan-950/50 flex items-center gap-2"
                  >
                    {submitting ? "Processing Issue..." : "Confirm & Execute Material Issue"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal Footer */}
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
