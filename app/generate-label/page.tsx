"use client";

import React, { useState, useEffect, Suspense } from "react";
import AppShell from "@/components/layout/AppShell";
import { Printer, Search, ArrowLeft, Zap } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";

export const dynamic = "force-dynamic";

function LabelContent() {
  const searchParams = useSearchParams();
  const initialItemCode = searchParams?.get("itemCode") || "";

  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [selectedCode, setSelectedCode] = useState(initialItemCode);
  const [item, setItem] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) setSession(sessionData.user);

        const itemsRes = await fetch("/api/items?limit=100");
        const itemsData = await itemsRes.json();
        if (itemsData.success) {
          setItems(itemsData.items || []);
          if (initialItemCode) {
            const found = itemsData.items.find((i: any) => i.itemCode === initialItemCode);
            if (found) setItem(found);
          }
        }
      } catch (e) {}
    }
    init();
  }, [initialItemCode]);

  useEffect(() => {
    if (selectedCode) {
      const found = items.find((i: any) => i.itemCode === selectedCode);
      if (found) {
        setItem(found);
      }
    }
  }, [selectedCode, items]);

  useEffect(() => {
    if (item) {
      async function gen() {
        try {
          const qrUrl = `${window.location.origin}/inventory/${item.itemCode}`;
          const dataUrl = await QRCode.toDataURL(qrUrl, { width: 140, margin: 1 });
          setQrDataUrl(dataUrl);

          setTimeout(() => {
            try {
              JsBarcode("#label-barcode-svg", item.barcode || item.itemCode, {
                format: "CODE128",
                width: 1.5,
                height: 40,
                displayValue: true,
                fontSize: 10,
              });
            } catch (e) {}
          }, 100);
        } catch (e) {}
      }
      gen();
    }
  }, [item]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Printer className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              Print Material Identification Label
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Generate standardized barcode & QR bin labels for physical store shelves and inventory tags.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Inventory
            </Link>

            {item && (
              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md transition-colors"
              >
                <Printer className="w-4 h-4" /> Print Label Tag
              </button>
            )}
          </div>
        </div>

        {/* Item Selector */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Select Item to Generate Label:
          </label>
          <select
            value={selectedCode}
            onChange={(e) => setSelectedCode(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-purple-500"
          >
            <option value="" className="bg-white dark:bg-slate-900">-- Choose Material Item --</option>
            {items.map((i) => (
              <option key={i.id} value={i.itemCode} className="bg-white dark:bg-slate-900">
                [{i.itemCode}] {i.itemName} {i.materialRegisterSerialNo ? `[Reg Sr: ${i.materialRegisterSerialNo}]` : ""} — ({i.category})
              </option>
            ))}
          </select>
        </div>

        {/* Printable Label Tag Container */}
        {item ? (
          <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-md space-y-4 print-area">
            <div className="border-b-2 border-slate-900 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-slate-900 rounded flex items-center justify-center">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-black tracking-wider text-slate-900 uppercase">NML ELECTRIC IMS</h2>
                  <p className="text-[9px] font-bold text-cyan-700 tracking-widest uppercase">
                    ELECTRICAL INVENTORY MANAGEMENT SYSTEM
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {item.materialRegisterSerialNo ? (
                  <span className="text-xs font-mono font-bold border-2 border-amber-600 bg-amber-50 text-amber-900 px-2 py-0.5 rounded">
                    MR SR: {item.materialRegisterSerialNo}
                  </span>
                ) : (
                  <span className="text-xs font-mono font-bold border-2 border-red-500 bg-red-50 text-red-700 px-2 py-0.5 rounded">
                    NO REG. SR.
                  </span>
                )}
                <span className="text-xs font-mono font-bold border-2 border-slate-900 px-2 py-0.5 rounded">
                  {item.itemCode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-xs">
              <div className="col-span-2 space-y-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Item Name</span>
                  <span className="text-sm font-bold text-slate-900 block leading-tight">{item.itemName}</span>
                </div>

                <div className="bg-amber-50/70 border border-amber-200 p-2 rounded">
                  <span className="text-[10px] font-bold uppercase text-amber-800 block">Material Register Serial Number</span>
                  <span className="text-sm font-mono font-bold text-amber-950 block">
                    {item.materialRegisterSerialNo || "MISSING — REQUIRED"}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Classification</span>
                  <span className="text-slate-800 font-medium block">
                    {[item.category, item.category1, item.category2, item.category3].filter(Boolean).join(" › ")}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Location</span>
                    <span className="font-bold text-slate-900">{item.location}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Unit</span>
                    <span className="font-bold text-slate-900">{item.unit}</span>
                  </div>
                </div>

                {item.specifications && item.specifications.length > 0 && (
                  <div className="pt-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Key Specifications</span>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {item.specifications.map((s: any) => (
                        <span key={s.id} className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-semibold">
                          {s.specificationDefinition?.label}: {s.value}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center justify-center border-l border-slate-200 pl-3 space-y-1">
                {qrDataUrl && <img src={qrDataUrl} alt="QR Label" className="w-28 h-28" />}
                <span className="text-[9px] font-mono text-slate-500">Scan for details</span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 flex flex-col items-center justify-center">
              <svg id="label-barcode-svg"></svg>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400 italic">
            Select a material item above to generate its printable store label tag.
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function GenerateLabelPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading label generator...</div>}>
      <LabelContent />
    </Suspense>
  );
}
