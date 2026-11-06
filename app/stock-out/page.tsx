"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { ArrowLeft, ArrowUpRight, CheckCircle2, AlertCircle, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EfficientMaterialSelector from "@/components/inventory/EfficientMaterialSelector";
import { getTodayDateString, isFutureDate } from "@/lib/utils/dateUtils";

export default function StockOutPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);

  const [selectedItemCode, setSelectedItemCode] = useState("");
  const [legacySerialNo, setLegacySerialNo] = useState("");
  const [transactionDate, setTransactionDate] = useState<string>(() => getTodayDateString());
  const [quantity, setQuantity] = useState<string>("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [issuedTo, setIssuedTo] = useState("");
  const [department, setDepartment] = useState("Electrical Maintenance");
  const [purpose, setPurpose] = useState("");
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
          if (sessionData.user?.department) {
            setDepartment(sessionData.user.department);
          }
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

  const currentAvailable = selectedItem ? selectedItem.quantity : 0;
  const numIssuedQty = parseFloat(quantity) || 0;
  const calculatedAfterBalance = currentAvailable - numIssuedQty;
  const isOverQuantity = selectedItem ? numIssuedQty > currentAvailable : false;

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
      setError("Stock OUT Date is required.");
      return;
    }

    if (isFutureDate(transactionDate)) {
      setError("Stock OUT Date cannot be in the future unless explicitly authorized.");
      return;
    }

    if (numIssuedQty <= 0) {
      setError("Issued quantity must be greater than zero.");
      return;
    }

    if (isOverQuantity) {
      setError(
        `Cannot issue ${numIssuedQty} ${selectedItem?.unit}. Available stock is only ${currentAvailable} ${selectedItem?.unit}.`
      );
      return;
    }

    if (!issuedTo.trim()) {
      setError("ISSUED TO (Recipient Employee/Contractor) is required.");
      return;
    }

    if (!department.trim()) {
      setError("DEPARTMENT is required.");
      return;
    }

    if (selectedItem && !selectedItem.materialRegisterSerialNo && !legacySerialNo.trim()) {
      setError("Material Register Serial Number is required before issuing this item.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/stock/out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemCode: selectedItemCode,
          quantity: numIssuedQty,
          transactionDate,
          materialRegisterSerialNo: legacySerialNo.trim() || undefined,
          referenceNumber: referenceNumber.trim() || null,
          issuedTo: issuedTo.trim(),
          department: department.trim(),
          purpose: purpose.trim() || null,
          remarks: remarks.trim() || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setLastTransaction({
          qty: numIssuedQty,
          unit: selectedItem?.unit || "PCS",
          serialNo: data.data.item.materialRegisterSerialNo || legacySerialNo.trim(),
          actualDate: transactionDate,
        });
        setSuccess(
          `Successfully issued ${numIssuedQty} ${selectedItem?.unit} to ${issuedTo.trim()}! Remaining stock balance: ${
            data.data.item.quantity
          } ${data.data.item.unit}`
        );
        setTransactionDate(getTodayDateString());
        setQuantity("");
        setReferenceNumber("");
        setIssuedTo("");
        setPurpose("");
        setRemarks("");
        // Refresh items catalog
        const refreshRes = await fetch("/api/items?limit=5000");
        const refreshData = await refreshRes.json();
        if (refreshData.success) setItems(refreshData.items);
      } else {
        setError(data.error || "Failed to process Stock OUT");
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowUpRight className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              Stock OUT (Issue Stock)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Issue electrical store items for plant maintenance and operations.</p>
          </div>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs self-start scada-btn-press"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Inventory
          </Link>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Material Issue Voucher Form</span>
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
                        <span className="px-2 py-0.5 bg-amber-600 text-white font-mono font-bold text-xs rounded animate-slide-up shadow-2xs">
                          −{lastTransaction.qty} {lastTransaction.unit}
                        </span>
                        {lastTransaction.serialNo && (
                          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-900 dark:text-amber-200 font-mono font-bold text-xs rounded border border-amber-500/30">
                            MR Sr: {lastTransaction.serialNo}
                          </span>
                        )}
                        {lastTransaction.actualDate && (
                          <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-900 dark:text-cyan-200 font-medium text-xs rounded border border-cyan-500/30">
                            Stock OUT Date: {lastTransaction.actualDate}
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
              {/* Efficient Material Selector */}
              <EfficientMaterialSelector
                items={items}
                selectedItemCode={selectedItemCode}
                onSelect={(code) => setSelectedItemCode(code)}
                loading={loadingItems}
                label="SELECT MATERIAL"
                required
              />

              <div className="flex items-center justify-between text-[11px] text-slate-500 -mt-3">
                <span>Select an existing catalog material to issue Stock OUT.</span>
                <Link
                  href="/inventory/add"
                  className="text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                >
                  + Material does not exist? Add New Material Master first &rarr;
                </Link>
              </div>

              {/* Material Register Serial Number verification / entry */}
              {selectedItem && (
                selectedItem.materialRegisterSerialNo ? (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-900 dark:text-amber-200 uppercase tracking-wider text-[11px]">
                      Material Register Serial Number:
                    </span>
                    <span className="font-mono font-bold text-amber-800 dark:text-amber-300 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 px-2 py-0.5 rounded">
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
                      This material has no registered serial number. In accordance with PSU compliance, you must enter the physical Material Register Serial Number before stock issue can be recorded.
                    </p>
                  </div>
                )
              )}

              {/* Stock Balance Comparison Card */}
              {selectedItem && (
                <div
                  className={`p-4 rounded-lg border grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs ${
                    isOverQuantity
                      ? "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900"
                      : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 font-medium block">Available Stock</span>
                    <span className="text-base font-black text-slate-900 dark:text-white">
                      {currentAvailable} {selectedItem.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 font-medium block">Issued Quantity</span>
                    <span className="text-base font-black text-amber-600 dark:text-amber-400">
                      {numIssuedQty} {selectedItem.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 font-medium block">After Issue Balance</span>
                    <span
                      className={`text-base font-black ${
                        calculatedAfterBalance < 0
                          ? "text-red-600 dark:text-red-400"
                          : calculatedAfterBalance <= selectedItem.minimumStock
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {calculatedAfterBalance} {selectedItem.unit}
                    </span>
                  </div>
                  {isOverQuantity && (
                    <div className="col-span-1 sm:col-span-3 text-red-700 dark:text-red-300 font-semibold flex items-center gap-1.5 pt-2 border-t border-red-200 dark:border-red-900">
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        Issued quantity cannot exceed available stock balance ({currentAvailable} {selectedItem.unit}).
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Stock OUT Date & Issue Reference */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Stock OUT Date <span className="text-red-500">*</span>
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
                    ISSUE REFERENCE <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="e.g. REQ-2026-0041 / WORK-892"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                  />
                </div>
              </div>

              {/* Issued Quantity */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  ISSUED QUANTITY <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Enter quantity to issue"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                  />
                  {selectedItem && (
                    <span className="absolute right-3.5 top-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {selectedItem.unit}
                    </span>
                  )}
                </div>
              </div>

              {/* Issued To & Department */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    ISSUED TO <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={issuedTo}
                    onChange={(e) => setIssuedTo(e.target.value)}
                    placeholder="e.g. Amit Sharma (Sr. Technician)"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    DEPARTMENT <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                  >
                    <option value="Electrical Maintenance" className="bg-white dark:bg-slate-900">Electrical Maintenance</option>
                    <option value="Substation Operations" className="bg-white dark:bg-slate-900">Substation Operations</option>
                    <option value="Switchgear & Protection" className="bg-white dark:bg-slate-900">Switchgear & Protection</option>
                    <option value="Power Plant Operations" className="bg-white dark:bg-slate-900">Power Plant Operations</option>
                    <option value="Instrumentation & Control" className="bg-white dark:bg-slate-900">Instrumentation & Control</option>
                  </select>
                </div>
              </div>

              {/* Purpose */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  PURPOSE
                </label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Emergency feeder repair at Substation 2"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 shadow-2xs"
                />
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  REMARKS
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Additional issue notes or authorization details..."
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
                  disabled={submitting || isOverQuantity}
                  className="px-6 py-2.5 rounded-md text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-4 h-4" />
                      <span>Issue Stock OUT</span>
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
