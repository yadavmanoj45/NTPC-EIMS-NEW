"use client";

import React, { useState } from "react";
import { X, Undo2, AlertCircle, ShieldCheck, Trash2, XCircle, Loader2 } from "lucide-react";

interface ReturnDetailModalProps {
  materialReturn: any;
  userRole?: string;
  userName?: string;
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export default function ReturnDetailModal({
  materialReturn,
  userRole = "VIEWER",
  userName,
  isOpen,
  onClose,
  onRefresh,
}: ReturnDetailModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");

  if (!isOpen || !materialReturn) return null;

  const handleInspection = async (action: "RETURN_TO_STOCK" | "SCRAP" | "REJECT") => {
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/returns/${materialReturn.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, remarks: remarks.trim() || undefined }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to perform return inspection (${action}).`);
      }

      onRefresh();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusColors: Record<string, string> = {
    PENDING_INSPECTION: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    RETURNED_TO_STOCK: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    SCRAPPED: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    REJECTED: "bg-red-500/10 text-red-400 border-red-500/30",
  };

  const conditionColors: Record<string, string> = {
    GOOD: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    DAMAGED: "text-red-400 bg-red-500/10 border-red-500/30",
    DEFECTIVE: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    NEEDS_REPAIR: "text-purple-400 bg-purple-500/10 border-purple-500/30",
  };

  const canInspect = (userRole === "ADMIN" || userRole === "STORE_MANAGER") && materialReturn.status === "PENDING_INSPECTION";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-400">
              <Undo2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">{materialReturn.returnNumber}</h2>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${statusColors[materialReturn.status] || ""}`}>
                  {materialReturn.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">Material Return Inspection Document</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 text-xs text-slate-300">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Details Card */}
          <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-800 space-y-3">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Material Name</span>
              <span className="font-semibold text-slate-100">{materialReturn.item?.itemName}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Item Code</span>
              <span className="font-mono text-cyan-400">{materialReturn.item?.itemCode}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Storage Location</span>
              <span className="font-semibold text-slate-200">{materialReturn.item?.location}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Returned Quantity</span>
              <span className="font-mono font-bold text-white">
                {materialReturn.quantity} {materialReturn.item?.unit}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Returned By</span>
              <span className="font-medium text-slate-200">{materialReturn.returnedBy} ({materialReturn.department})</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-500">Material Condition</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${conditionColors[materialReturn.condition] || ""}`}>
                {materialReturn.condition}
              </span>
            </div>
            {materialReturn.verifiedBy && (
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-500">Inspected By</span>
                <span className="font-medium text-slate-200">
                  {materialReturn.verifiedBy} ({new Date(materialReturn.verifiedAt).toLocaleDateString()})
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Remarks</span>
              <span className="font-medium text-slate-300">{materialReturn.remarks || "—"}</span>
            </div>
          </div>

          {/* Inspection Decision Area */}
          {canInspect && (
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-3">
              <h3 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                Manager Inspection & Restock Decision
              </h3>
              <input
                type="text"
                placeholder="Inspection notes / remarks..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              />

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleInspection("RETURN_TO_STOCK")}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded text-xs shadow-md transition-colors flex items-center gap-1.5"
                >
                  {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  Restock (Add to Inventory)
                </button>

                <button
                  type="button"
                  onClick={() => handleInspection("SCRAP")}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded text-xs shadow-md transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Mark Scrapped
                </button>

                <button
                  type="button"
                  onClick={() => handleInspection("REJECT")}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-red-500/20 text-red-400 border border-slate-700 hover:border-red-500/30 rounded text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject Return
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
