"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import MotionCard from "@/components/ui/MotionCard";
import {
  Package,
  Layers,
  Sliders,
  ArrowDownLeft,
  ArrowUpRight,
  Edit,
  Printer,
  QrCode,
  History,
  ArrowLeft,
  Calendar,
  User,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { formatDDMMYYYY } from "@/lib/utils/dateUtils";

export default function ItemDetailsPage() {
  const params = useParams();
  const itemCode = (params?.itemCode as string) || "";

  const [session, setSession] = useState<any>(null);
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    async function loadItem() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        }

        const res = await fetch(`/api/items/${itemCode}`);
        const data = await res.json();
        if (data.success) {
          setItem(data.data);

          // Generate QR Data URL pointing to /inventory/[itemCode]
          const qrUrl = `${window.location.origin}/inventory/${data.data.itemCode}`;
          const qrCodeSvg = await QRCode.toDataURL(qrUrl, { width: 160, margin: 1 });
          setQrDataUrl(qrCodeSvg);
        } else {
          setError(data.error || "Item not found");
        }
      } catch (err: any) {
        setError(err.message || "Failed to load item details");
      } finally {
        setLoading(false);
      }
    }
    loadItem();
  }, [itemCode]);

  useEffect(() => {
    if (item && item.barcode) {
      try {
        JsBarcode("#barcode-svg", item.barcode, {
          format: "CODE128",
          width: 1.8,
          height: 50,
          displayValue: true,
          fontSize: 12,
          background: "transparent",
          lineColor: "#0f172a",
        });
      } catch (e) {
        console.error("Barcode render error", e);
      }
    }
  }, [item]);

  if (loading) {
    return (
      <AppShell userSession={session}>
        <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Loading Material 360° specifications...</span>
        </div>
      </AppShell>
    );
  }

  if (error || !item) {
    return (
      <AppShell userSession={session}>
        <div className="max-w-3xl mx-auto p-6 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto" />
          <h2 className="text-sm font-bold text-red-800 dark:text-red-300">{error || "Item Not Found"}</h2>
          <p className="text-xs text-red-600 dark:text-red-400">The requested material item code [{itemCode}] does not exist in stores.</p>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-white dark:bg-slate-800 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Inventory List
          </Link>
        </div>
      </AppShell>
    );
  }

  const classificationParts = [
    item.category ? (item.categoryOther ? `${item.category} (${item.categoryOther})` : item.category) : null,
    item.category1 ? (item.category1Other ? `${item.category1} (${item.category1Other})` : item.category1) : null,
    item.category2 ? (item.category2Other ? `${item.category2} (${item.category2Other})` : item.category2) : null,
    item.category3 ? (item.category3Other ? `${item.category3} (${item.category3Other})` : item.category3) : null,
    item.category4 ? (item.category4Other ? `${item.category4} (${item.category4Other})` : item.category4) : null,
    item.category5 ? (item.category5Other ? `${item.category5} (${item.category5Other})` : item.category5) : null,
  ].filter(Boolean);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "IN_STOCK":
        return (
          <span className="px-2.5 py-1 text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-800 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            IN STOCK
          </span>
        );
      case "LOW_STOCK":
        return (
          <span className="px-2.5 py-1 text-xs font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 rounded-full border border-amber-300 dark:border-amber-800 animate-soft-amber-pulse inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            LOW STOCK
          </span>
        );
      case "OUT_OF_STOCK":
        return (
          <span className="px-2.5 py-1 text-xs font-bold bg-red-100 dark:bg-red-950/80 text-red-800 dark:text-red-300 rounded-full border border-red-300 dark:border-red-800 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            OUT OF STOCK
          </span>
        );
      default:
        return <span className="px-2.5 py-1 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full">{status}</span>;
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Action Bar & Material 360° Identity Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center gap-3">
            <Link
              href="/inventory"
              className="p-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors scada-btn-press"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold bg-cyan-600 text-white px-2 py-0.5 rounded tracking-wider uppercase flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-300" /> MATERIAL 360°
                </span>
                <span className="text-xs font-mono font-bold bg-slate-900 dark:bg-slate-950 text-white px-2 py-0.5 rounded border border-slate-700">
                  {item.itemCode}
                </span>
                <span className="text-xs font-mono font-bold bg-cyan-700 text-white px-2 py-0.5 rounded border border-cyan-500">
                  Reg Sr: {item.materialRegisterSerialNo || "MISSING"}
                </span>
                {getStatusBadge(item.status)}
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 tracking-tight">{item.itemName}</h1>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {session?.role !== "VIEWER" && (
              <>
                <Link
                  href="/stock-in"
                  className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
                >
                  <ArrowDownLeft className="w-4 h-4 scada-icon-up" /> Stock IN
                </Link>

                <Link
                  href="/stock-out"
                  className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
                >
                  <ArrowUpRight className="w-4 h-4 scada-icon-down" /> Stock OUT
                </Link>

                <Link
                  href={`/inventory/${item.itemCode}/edit`}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
                >
                  <Edit className="w-4 h-4 scada-icon-rotate" /> Edit
                </Link>
              </>
            )}

            <Link
              href={`/generate-label?itemCode=${item.itemCode}`}
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors shadow-2xs flex items-center gap-1.5 scada-btn-magnetic group"
            >
              <Printer className="w-4 h-4 scada-icon-up" /> Print Label
            </Link>
          </div>
        </div>

        {/* Legacy Missing Serial Number Notification Banner */}
        {!item.materialRegisterSerialNo && (
          <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              <div>
                <p className="font-bold text-amber-900 dark:text-amber-200">Missing Material Register Serial Number</p>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                  This legacy inventory record has no serial number. Authorized serial number entry is required before new stock operations can proceed.
                </p>
              </div>
            </div>
            {session?.role !== "VIEWER" && (
              <Link
                href={`/inventory/${item.itemCode}/edit`}
                className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-md shadow-2xs whitespace-nowrap transition-colors"
              >
                Complete Serial No.
              </Link>
            )}
          </div>
        )}

        {/* Main Enterprise Card Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Basic Info, Classification, Specifications, History */}
          <div className="lg:col-span-2 space-y-6">
            {/* Electrical Classification Path Display */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-3 stagger-1">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Electrical Classification Path
              </h2>

              <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
                {classificationParts.map((part, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <span className="text-slate-400 font-bold">›</span>}
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-2xs">
                      {part}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Basic Information Panel */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-4 stagger-2">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <Package className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Basic Material Information
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Item Code</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">{item.itemCode}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Material Register Serial No</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">
                    {item.materialRegisterSerialNo ? (
                      <span className="text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                        {item.materialRegisterSerialNo}
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/80 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                        Missing Reg. Sr. No.
                      </span>
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Unit of Measure</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{item.unit}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Storage Location</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{item.location}</span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Description</span>
                  <p className="text-slate-800 dark:text-slate-200 mt-0.5">{item.description || "No description provided."}</p>
                </div>
              </div>
            </div>

            {/* Dynamic Branch Specifications */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-4 stagger-3">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Branch Dynamic Specifications
              </h2>

              {item.specifications && item.specifications.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {item.specifications.map((spec: any) => (
                    <div key={spec.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">{spec.specificationDefinition?.label || spec.specificationDefinition?.name}</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic py-2">No dynamic specifications attached to this item.</p>
              )}
            </div>

            {/* Stock Movement History Table */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-4 stagger-4">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <History className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Stock Transaction Ledger
              </h2>

              {item.transactions && item.transactions.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold uppercase">
                        <th className="p-2.5">Type</th>
                        <th className="p-2.5">Transaction Date</th>
                        <th className="p-2.5">Recorded At</th>
                        <th className="p-2.5">Qty</th>
                        <th className="p-2.5">Balance Change</th>
                        <th className="p-2.5">Reference</th>
                        <th className="p-2.5">Issued To</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {item.transactions.map((tx: any) => (
                        <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                          <td className="p-2.5">
                            <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                              tx.transactionType === "IN" ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300" : "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300"
                            }`}>
                              {tx.transactionType}
                            </span>
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            {tx.transactionDate ? (
                              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                {formatDDMMYYYY(tx.transactionDate)}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic font-mono">-</span>
                            )}
                          </td>
                          <td className="p-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono text-[11px]">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-2.5 font-bold text-slate-900 dark:text-slate-100">{tx.quantity}</td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400 font-mono">{tx.balanceBefore} → <span className="font-bold text-slate-900 dark:text-slate-100">{tx.balanceAfter}</span></td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400">{tx.referenceNumber || "-"}</td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400">{tx.issuedTo || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">No stock transactions recorded yet.</p>
              )}
            </div>
          </div>

          {/* Right Column (1 Col): Quantities, Printables, Audit */}
          <div className="space-y-6">
            {/* Inventory Status Card with 3D MotionCard */}
            <MotionCard maxTilt={2} scale={1.005} className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-4">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2.5">
                Current Stock Summary
              </h2>

              <div className="text-center py-4 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Available Balance</span>
                <div className="text-3xl font-black text-slate-900 dark:text-white font-mono">
                  {item.quantity} <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">{item.unit}</span>
                </div>
                <div className="pt-2">{getStatusBadge(item.status)}</div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Min Threshold</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">{item.minimumStock} {item.unit}</span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Max Limit</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">{item.maximumStock} {item.unit}</span>
                </div>
              </div>
            </MotionCard>

            {/* Identification & Printable Label Cards */}
            <MotionCard maxTilt={2} scale={1.005} className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-4">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between">
                <span>Identification Labels</span>
                <QrCode data-parallax-layer="2" className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              </h2>

              {/* QR Code */}
              <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2">
                {qrDataUrl && (
                  <img src={qrDataUrl} alt={`QR Code for ${item.itemCode}`} className="w-32 h-32 border border-white rounded shadow-2xs" />
                )}
                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 text-center">Scan with QR Scanner for live specifications & stock balance</span>
              </div>

              {/* Barcode */}
              <div className="flex flex-col items-center justify-center p-3 bg-white dark:bg-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg overflow-x-auto">
                <svg id="barcode-svg" className="max-w-full"></svg>
              </div>

              <Link
                href={`/generate-label?itemCode=${item.itemCode}`}
                className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 transition-colors scada-btn-magnetic group"
              >
                <Printer className="w-4 h-4 scada-icon-up" /> Print Store Barcode Label
              </Link>
            </MotionCard>

            {/* Audit & Metadata Card */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs p-6 space-y-3 text-xs">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center justify-between">
                <span>Audit & Traceability</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </h2>
              <div className="space-y-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-amber-700 dark:text-amber-400">Material Register Sr.</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-amber-200">
                    {item.materialRegisterSerialNo || <span className="text-red-500 italic font-normal">MISSING</span>}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-slate-400" /> Created By</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.createdBy}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400" /> Created Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
                {item.updatedBy && (
                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2">
                    <span>Updated By</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{item.updatedBy}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
