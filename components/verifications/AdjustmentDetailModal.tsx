"use client";

import React, { useState } from "react";
import { X, Sliders, AlertTriangle, ShieldCheck, Loader2, ArrowRight } from "lucide-react";

interface AdjustmentDetailModalProps {
  adjustment: any;
  userRole?: string;
  userName?: string;
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export default function AdjustmentDetailModal({
  adjustment,
  userRole = "VIEWER",
  userName,
  isOpen,
  onClose,
  onRefresh,
}: AdjustmentDetailModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !adjustment) return null;

  const handleAction = async (action: "approve" | "reject" | "execute") => {
    setError(null);
    setIsSubmitting(true);

    try {
      const url = `/api/stock-adjustments/${adjustment.id}/${action}`;
      const res = await fetch(url, { method: "POST" });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to ${action} stock adjustment.`);
      }

      onRefresh();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isShortage = adjustment.adjustmentQty < 0;
  const isExcess = adjustment.adjustmentQty > 0;
  const unit = adjustment.item?.unit || "";

  const canApprove = (userRole === "ADMIN" || userRole === "STORE_MANAGER") && adjustment.status === "PENDING";
  const canExecute = (userRole === "ADMIN" || userRole === "STORE_MANAGER") && adjustment.status === "APPROVED";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">{adjustment.adjustmentNumber}</h2>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                  adjustment.status === "COMPLETED"
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : adjustment.status === "APPROVED"
                    ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30"
                    : adjustment.status === "PENDING"
                    ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                    : "bg-slate-800 text-slate-400 border-slate-700"
                }`}>
                  {adjustment.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">Material Stock Adjustment Document</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 text-xs text-slate-300">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* WARNING BANNER PRE-EXECUTION */}
          {isShortage && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-300 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-red-400">
                  ⚠️ STOCK WILL DECREASE BY {Math.abs(adjustment.adjustmentQty)} {unit}
                </p>
                <p className="text-[11px] text-red-300/80 mt-1">
                  Physical count confirmed a shortage. Executing this adjustment will deduct {Math.abs(adjustment.adjustmentQty)} {unit} from {adjustment.location} store.
                </p>
              </div>
            </div>
          )}

          {isExcess && (
            <div className="p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-300 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-cyan-300">
                  ℹ️ STOCK WILL INCREASE BY +{adjustment.adjustmentQty} {unit}
                </p>
                <p className="text-[11px] text-cyan-300/80 mt-1">
                  Physical count confirmed an excess. Executing this adjustment will credit +{adjustment.adjustmentQty} {unit} to {adjustment.location} store.
                </p>
              </div>
            </div>
          )}

          {/* Details Table */}
          <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-800 space-y-3">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Material Name</span>
              <span className="font-semibold text-slate-100">{adjustment.item?.itemName}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Item Code</span>
              <span className="font-mono text-cyan-400">{adjustment.item?.itemCode}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Material Register Serial Number</span>
              <span className="font-mono text-amber-300 font-semibold">{adjustment.item?.materialRegisterSerialNo || "—"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Storage Location</span>
              <span className="font-semibold text-slate-200">{adjustment.location}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">System Qty Snapshot</span>
              <span className="font-mono">{adjustment.systemQty} {unit}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Observed Physical Qty</span>
              <span className="font-mono font-bold text-white">{adjustment.physicalQty} {unit}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Net Adjustment Quantity</span>
              <span className={`font-mono font-bold ${isShortage ? "text-red-400" : "text-cyan-300"}`}>
                {adjustment.adjustmentQty > 0 ? `+${adjustment.adjustmentQty}` : adjustment.adjustmentQty} {unit}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Reason / Remarks</span>
              <span className="font-medium text-slate-200">{adjustment.reason}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Requested By</span>
              <span className="font-medium text-slate-300">{adjustment.requestedBy}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white">
            Close
          </button>

          <div className="flex items-center gap-3">
            {canApprove && (
              <>
                <button
                  onClick={() => handleAction("reject")}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/20 text-red-400 text-xs font-semibold rounded border border-slate-700"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleAction("approve")}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded shadow-lg shadow-cyan-600/20"
                >
                  Approve Adjustment
                </button>
              </>
            )}

            {canExecute && (
              <button
                onClick={() => handleAction("execute")}
                disabled={isSubmitting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-emerald-600/20 flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                Execute Stock Adjustment
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
