"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { ArrowLeft, ArrowDownLeft, CheckCircle2, AlertCircle, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EfficientMaterialSelector from "@/components/inventory/EfficientMaterialSelector";
import { getTodayDateString, isFutureDate } from "@/lib/utils/dateUtils";

export default function StockInPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);

  const [selectedItemCode, setSelectedItemCode] = useState("");
  const [legacySerialNo, setLegacySerialNo] = useState("");
  const [transactionDate, setTransactionDate] = useState<string>(() => getTodayDateString());
  const [quantity, setQuantity] = useState<string>("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastTransaction, setLastTransaction] = useState<{ qty: number; unit: string; serialNo?: string; actualDate?: string } | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        }

        const itemsRes = await fetch("/api/items?limit=5000");
        const itemsData = await itemsRes.json();
        if (itemsData.success) {
          setItems(itemsData.items || []);
        }
      } catch (err) {
        console.error("Initialization failed", err);
      } finally {
        setLoadingItems(false);
      }
    }
    init();
  }, []);

  const selectedItem = items.find((i) => i.itemCode === selectedItemCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLastTransaction(null);

    if (!selectedItemCode) {
      setError("Please select a material.");
      return;
    }

    if (!transactionDate) {
      setError("Stock IN Date is required.");
      return;
    }

    if (isFutureDate(transactionDate)) {
      setError("Stock IN Date cannot be in the future unless explicitly authorized.");
      return;
    }

    const numQty = parseFloat(quantity);
    if (isNaN(numQty) || numQty <= 0) {
      setError("Received quantity must be greater than zero.");
      return;
    }

    if (selectedItem && !selectedItem.materialRegisterSerialNo && !legacySerialNo.trim()) {
      setError("Material Register Serial Number is required to record stock for this item.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/stock/in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemCode: selectedItemCode,
          quantity: numQty,
          transactionDate,
          materialRegisterSerialNo: legacySerialNo.trim() || undefined,
          referenceNumber: referenceNumber.trim() || null,
          remarks: remarks.trim() || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setLastTransaction({
          qty: numQty,
          unit: selectedItem?.unit || "PCS",
          serialNo: data.data.item.materialRegisterSerialNo || legacySerialNo.trim(),
          actualDate: transactionDate,
        });
        setSuccess(
          `Successfully received ${numQty} ${selectedItem?.unit || "units"} into stock! Updated balance: ${
            data.data.item.quantity
          } ${data.data.item.unit}`
        );
        setTransactionDate(getTodayDateString());
        setQuantity("");
        setReferenceNumber("");
        setRemarks("");
        // Refresh items catalog
        const refreshRes = await fetch("/api/items?limit=5000");
        const refreshData = await refreshRes.json();
        if (refreshData.success) setItems(refreshData.items);
      } else {
        setError(data.error || "Failed to process Stock IN");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during submission");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowDownLeft className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              Stock IN (Receive Stock)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Receive and add new quantities into the stores.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/stock-in/import"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-2xs self-start"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Smart Sequential Import
            </Link>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs self-start scada-btn-press"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Inventory
            </Link>
          </div>
        </div>

        {/* Enterprise Stock IN Card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Stock Receipt Voucher Form
            </span>
            <span className="text-xs text-cyan-700 dark:text-cyan-300 font-semibold bg-cyan-50 dark:bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
              NML ELECTRIC IMS
            </span>
          </div>

          <div className="p-6 sm:p-8">
            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-3 animate-slide-up">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {lastTransaction && (
                      <>
                        <span className="px-2 py-0.5 bg-emerald-600 text-white font-mono font-bold text-xs rounded animate-slide-up shadow-2xs">
                          +{lastTransaction.qty} {lastTransaction.unit}
                        </span>
                        {lastTransaction.serialNo && (
                          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-900 dark:text-amber-200 font-mono font-bold text-xs rounded border border-amber-500/30">
                            MR Sr: {lastTransaction.serialNo}
                          </span>
                        )}
                        {lastTransaction.actualDate && (
                          <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-900 dark:text-cyan-200 font-medium text-xs rounded border border-cyan-500/30">
                            Stock IN Date: {lastTransaction.actualDate}
                          </span>
                        )}
                      </>
                    )}
                    <span className="font-extrabold text-xs text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                      ✓ Stock transaction completed
                    </span>
                  </div>
                  <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">{success}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Efficient Material Selector with Category Cascade & Search */}
              <EfficientMaterialSelector
                items={items}
                selectedItemCode={selectedItemCode}
                onSelect={(code) => setSelectedItemCode(code)}
                loading={loadingItems}
                label="SELECT MATERIAL"
                required
              />

              <div className="flex items-center justify-between text-[11px] text-slate-500 -mt-3">
                <span>Select an existing catalog material to record Stock IN.</span>
                <Link
                  href="/inventory/add"
                  className="text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                >
                  + Material does not exist? Add New Material Master first &rarr;
                </Link>
              </div>

              {/* Material Register Serial Number verification / entry */}
              {selectedItem && (
                selectedItem.materialRegisterSerialNo ? (
                  <div className="p-3 bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-900 dark:text-cyan-200 uppercase tracking-wider text-[11px]">
                      Material Register Serial Number:
                    </span>
                    <span className="font-mono font-bold text-cyan-800 dark:text-cyan-300 bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-700 px-2 py-0.5 rounded">
                      {selectedItem.materialRegisterSerialNo}
                    </span>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                      Material Register Serial Number <span className="text-red-500">*</span> (Legacy Item Completion)
                    </label>
                    <input
                      type="text"
                      required
                      value={legacySerialNo}
                      onChange={(e) => setLegacySerialNo(e.target.value)}
                      placeholder="Enter serial number from Material Register"
                      className="w-full bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-md px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <p className="text-[11px] text-amber-800 dark:text-amber-400">
                      This material record was migrated without a register serial. Authorized manual entry from physical Material Register is required to record stock receipt.
                    </p>
                  </div>
                )
              )}

              {/* Stock IN Date & Received Quantity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Stock IN Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    max={getTodayDateString()}
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Default: today. Previous dates permitted. Future dates blocked.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    RECEIVED QUANTITY <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="Enter quantity to add"
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                    />
                    {selectedItem && (
                      <span className="absolute right-3.5 top-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {selectedItem.unit}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Reference / Invoice Number */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  REFERENCE / INVOICE NUMBER
                </label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. INV-2026-90412 / PO-8841"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                />
              </div>

              {/* Remarks / Description */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  REMARKS / DESCRIPTION
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter details, batch number, inspection remarks, supplier name..."
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => router.push("/inventory")}
                  className="px-4 py-2.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Back
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-md text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <ArrowDownLeft className="w-4 h-4" />
                      <span>Receive Stock IN</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
