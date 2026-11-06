"use client";

import React, { useState } from "react";
import { X, CheckSquare, AlertCircle, CheckCircle2, XCircle, ArrowRight, ShieldCheck, Loader2 } from "lucide-react";

interface VerificationDetailModalProps {
  verification: any;
  userRole?: string;
  userName?: string;
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export default function VerificationDetailModal({
  verification,
  userRole = "VIEWER",
  userName,
  isOpen,
  onClose,
  onRefresh,
}: VerificationDetailModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  if (!isOpen || !verification) return null;

  const statusColors: Record<string, string> = {
    DRAFT: "bg-slate-800 text-slate-300 border-slate-700",
    SUBMITTED: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    APPROVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    REJECTED: "bg-red-500/10 text-red-400 border-red-500/30",
    COMPLETED: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    CANCELLED: "bg-slate-800 text-slate-500 border-slate-700",
  };

  const handleAction = async (action: "submit" | "approve" | "reject" | "execute-adj", adjId?: string) => {
    setError(null);
    setIsSubmitting(true);

    try {
      let url = `/api/stock-verifications/${verification.id}/${action}`;
      let body: any = undefined;

      if (action === "reject") {
        if (!rejectionReason.trim()) {
          throw new Error("Please provide a rejection reason.");
        }
        body = JSON.stringify({ rejectionReason });
      }

      if (action === "execute-adj" && adjId) {
        url = `/api/stock-adjustments/${adjId}/execute`;
      }

      const res = await fetch(url, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to perform ${action}.`);
      }

      onRefresh();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const canApprove = (userRole === "ADMIN" || userRole === "STORE_MANAGER") && verification.status === "SUBMITTED";
  const canSubmit = verification.status === "DRAFT";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-4xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-cyan-400">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">{verification.verificationNumber}</h2>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${statusColors[verification.status] || ""}`}>
                  {verification.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">Location: {verification.location}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Key Details Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-950/60 rounded-lg border border-slate-800 text-xs">
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Verified By</span>
              <span className="font-semibold text-slate-200">{verification.verifiedBy}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Approved By</span>
              <span className="font-semibold text-slate-200">{verification.approvedBy || "—"}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Total Materials</span>
              <span className="font-semibold text-slate-200">{verification.totalItemsCount}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Variance Count</span>
              <span className={`font-semibold ${verification.totalVarianceCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                {verification.totalVarianceCount} items
              </span>
            </div>
          </div>

          {/* Verification Items Table */}
          <div>
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">Physical Count Snapshot</h3>
            <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950/40">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-900 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-2 px-3">Item Code</th>
                    <th className="py-2 px-3">Material Register Serial Number</th>
                    <th className="py-2 px-3">Material Name</th>
                    <th className="py-2 px-3 text-right">System Qty</th>
                    <th className="py-2 px-3 text-right">Physical Qty</th>
                    <th className="py-2 px-3 text-center">Variance</th>
                    <th className="py-2 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs text-slate-300">
                  {verification.items?.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-800/30">
                      <td className="py-2 px-3 font-mono text-cyan-400">{item.item?.itemCode || "—"}</td>
                      <td className="py-2 px-3 font-mono text-amber-300 font-semibold">
                        {item.item?.materialRegisterSerialNo ? (
                          <span>{item.item.materialRegisterSerialNo}</span>
                        ) : (
                          <span className="text-amber-500/70 text-[11px] italic font-normal">Missing Reg. Sr. No.</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-200">{item.item?.itemName || "—"}</td>
                      <td className="py-2 px-3 text-right font-mono">{item.systemQty} {item.unit || item.item?.unit}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-white">{item.physicalQty} {item.unit || item.item?.unit}</td>
                      <td className="py-2 px-3 text-center font-mono font-bold">
                        {item.variance === 0 ? (
                          <span className="text-slate-400 font-normal">0</span>
                        ) : item.variance < 0 ? (
                          <span className="text-red-400">{item.variance}</span>
                        ) : (
                          <span className="text-cyan-300">+{item.variance}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          item.status === "MATCHED"
                            ? "bg-slate-800 text-slate-400 border-slate-700"
                            : item.status === "ADJUSTED"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        }`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Linked Stock Adjustments Section */}
          {verification.adjustments && verification.adjustments.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">Generated Stock Adjustments</h3>
              <div className="space-y-2">
                {verification.adjustments.map((adj: any) => (
                  <div key={adj.id} className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-cyan-400">{adj.adjustmentNumber}</span>
                        <span className="font-medium text-slate-200">{adj.item?.itemName}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        System: <span className="font-mono">{adj.systemQty}</span> $\rightarrow$ Physical: <span className="font-mono">{adj.physicalQty}</span> | Adjustment: <span className={`font-mono font-bold ${adj.adjustmentQty < 0 ? "text-red-400" : "text-cyan-300"}`}>{adj.adjustmentQty > 0 ? `+${adj.adjustmentQty}` : adj.adjustmentQty}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${statusColors[adj.status] || ""}`}>
                        {adj.status}
                      </span>

                      {adj.status === "APPROVED" && (userRole === "ADMIN" || userRole === "STORE_MANAGER") && (
                        <button
                          onClick={() => handleAction("execute-adj", adj.id)}
                          disabled={isSubmitting}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Execute Stock Adjustment
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rejection Input Box */}
          {showRejectBox && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg space-y-3">
              <label className="block text-xs font-semibold text-red-300 uppercase tracking-wider">
                Rejection Reason (Required)
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Specify reason for rejecting this physical verification session..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                rows={2}
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowRejectBox(false)}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleAction("reject")}
                  disabled={isSubmitting}
                  className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white">
            Close
          </button>

          <div className="flex items-center gap-3">
            {canSubmit && (
              <button
                onClick={() => handleAction("submit")}
                disabled={isSubmitting}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-cyan-600/20 transition-all flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                Submit Verification
              </button>
            )}

            {canApprove && !showRejectBox && (
              <>
                <button
                  onClick={() => setShowRejectBox(true)}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-slate-800 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold rounded-lg border border-slate-700 hover:border-red-500/30 transition-colors"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleAction("approve")}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Approve Verification
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
