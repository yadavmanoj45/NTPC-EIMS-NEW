"use client";

import React, { useState, useEffect, useRef } from "react";
import AppShell from "@/components/layout/AppShell";
import {
  ArrowLeft,
  Upload,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  RefreshCw,
  Eye,
  SkipForward,
  Check,
  Download,
  ShieldCheck,
  Clock,
  Layers,
  ChevronRight,
  Edit3,
  X,
  FileCheck,
  Calendar,
  Table as TableIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { escapeCsvCell, formatSerialForExcel } from "@/lib/utils/exportUtils";

const PROCESSING_STAGES = [
  "Uploading",
  "Validating",
  "Preparing Image",
  "Extracting Text",
  "Parsing Rows",
  "Matching Catalog",
  "Preparing Verification",
  "Ready",
];

export default function SmartSequentialStockInPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  // Batch & Workflow States
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [processingStage, setProcessingStage] = useState<string>("IDLE");
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [batchData, setBatchData] = useState<any | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Mandatory Stock IN Date state (defaults to today, allows past dates)
  const [stockInDate, setStockInDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Edit / Complete missing data modal state
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<any>({
    verifiedSerialNo: "",
    verifiedItemName: "",
    verifiedItemCode: "",
    verifiedQty: "",
    verifiedUnit: "",
    verifiedCategory: "",
    verifiedLocation: "Pagar Substation",
    verifiedSpecs: "",
    referenceNumber: "",
    remarks: "",
  });

  // Action submission states
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [skipModalOpen, setSkipModalOpen] = useState(false);
  const [skipReason, setSkipReason] = useState("");
  const [confirmPostAllModalOpen, setConfirmPostAllModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        }

        const masterRes = await fetch("/api/master/categories");
        const masterData = await masterRes.json();
        if (masterData.success) {
          setCategories(masterData.categories || []);
        }

        const unitsRes = await fetch("/api/master/units");
        const unitsData = await unitsRes.json();
        if (unitsData.success) {
          setUnits(unitsData.units || unitsData.data || []);
        }
      } catch (err) {
        console.error("Initialization error:", err);
      }
    }
    init();
  }, []);

  // Handle File Upload & Staging Extraction with multi-stage progress
  const handleFileUpload = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!file) return;

    // Strict 15MB file size validation
    const MAX_SIZE = 15 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setUploadError(
        `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 15 MB limit. Please compress or select a smaller image.`
      );
      return;
    }

    setUploading(true);
    setUploadError(null);
    setActionMessage(null);
    setProcessingStage("Uploading");

    const controller = new AbortController();
    setAbortController(controller);

    const formData = new FormData();
    formData.append("file", file);

    // Dynamic processing stage sequence
    const stageTimers: NodeJS.Timeout[] = [];
    stageTimers.push(setTimeout(() => setProcessingStage("Validating"), 350));
    stageTimers.push(setTimeout(() => setProcessingStage("Preparing Image"), 800));
    stageTimers.push(setTimeout(() => setProcessingStage("Extracting Text"), 1500));
    stageTimers.push(setTimeout(() => setProcessingStage("Parsing Rows"), 2600));
    stageTimers.push(setTimeout(() => setProcessingStage("Matching Catalog"), 3400));
    stageTimers.push(setTimeout(() => setProcessingStage("Preparing Verification"), 4100));

    try {
      const res = await fetch("/api/stock/import/upload", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      stageTimers.forEach(clearTimeout);

      const data = await res.json();
      if (data.success && data.batch) {
        setProcessingStage("Ready");
        setBatchData(data.batch);

        // Pre-fill Stock IN Date if detected from document
        if (data.extractionMeta?.detectedReceiptDate) {
          const parts = data.extractionMeta.detectedReceiptDate.split(/[\/\-]/);
          if (parts.length === 3) {
            const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
            const m = parts[1].padStart(2, "0");
            const d = parts[0].padStart(2, "0");
            setStockInDate(`${y}-${m}-${d}`);
          }
        }

        // Find first item that is not posted or skipped
        const firstPendingIdx = data.batch.items.findIndex(
          (i: any) => i.status !== "POSTED" && i.status !== "SKIPPED"
        );
        setCurrentIndex(firstPendingIdx >= 0 ? firstPendingIdx : 0);
      } else {
        setProcessingStage("Error");
        setUploadError(data.error || "Failed to process the uploaded file.");
      }
    } catch (err: any) {
      stageTimers.forEach(clearTimeout);
      setProcessingStage("Error");
      if (err.name === "AbortError") {
        setUploadError("Processing was cancelled by the operator.");
      } else {
        setUploadError(err.message || "Network error occurred during file extraction.");
      }
    } finally {
      setUploading(false);
      setAbortController(null);
    }
  };

  // Cancel running extraction
  const handleCancelProcessing = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
    setUploading(false);
    setProcessingStage("IDLE");
  };

  // Refresh Batch Status
  const refreshBatch = async (batchId: string) => {
    try {
      const res = await fetch(`/api/stock/import/batch/${batchId}`);
      const data = await res.json();
      if (data.success && data.batch) {
        setBatchData(data.batch);
      }
    } catch (err) {
      console.error("Failed to refresh batch:", err);
    }
  };

  const currentItem = batchData?.items ? batchData.items[currentIndex] : null;

  // Open Edit Form for Current Item
  const handleOpenEdit = (item: any) => {
    setEditingItem(item);
    setEditForm({
      verifiedSerialNo: item.verifiedSerialNo || item.extractedSerialNo || "",
      verifiedItemName: item.verifiedItemName || item.extractedItemName || "",
      verifiedItemCode: item.verifiedItemCode || item.extractedItemCode || "",
      verifiedQty: item.verifiedQty !== null ? item.verifiedQty : (item.extractedQty || ""),
      verifiedUnit: item.verifiedUnit || item.extractedUnit || (units[0]?.name || "Numbers"),
      verifiedCategory: item.verifiedCategory || item.extractedCategory || (categories[0]?.name || ""),
      verifiedLocation: item.verifiedLocation || item.extractedLocation || "Pagar Substation",
      verifiedSpecs: item.verifiedSpecs || item.extractedSpecs || "",
      referenceNumber: item.referenceNumber || "",
      remarks: item.remarks || "",
    });
  };

  // Save Edited Item Data
  const handleSaveEdit = async () => {
    if (!editingItem || !batchData) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/item/${editingItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const data = await res.json();
      if (data.success) {
        await refreshBatch(batchData.id);
        setEditingItem(null);
        setActionMessage({ type: "success", text: `Item #${editingItem.rowNumber} details updated and revalidated.` });
      } else {
        setActionMessage({ type: "error", text: data.error || "Failed to save item details." });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message || "Failed to update item." });
    } finally {
      setActionLoading(false);
    }
  };

  // Confirm Matched Candidate
  const handleSelectCandidate = async (candidate: any) => {
    if (!currentItem || !batchData) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/item/${currentItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetItemId: candidate.id,
          verifiedItemCode: candidate.itemCode,
          verifiedItemName: candidate.itemName,
          verifiedUnit: candidate.unit,
          verifiedCategory: candidate.category,
          verifiedLocation: candidate.location,
          matchStatus: "EXACT_NAME",
        }),
      });

      const data = await res.json();
      if (data.success) {
        await refreshBatch(batchData.id);
        setActionMessage({
          type: "success",
          text: `Matched with existing catalog item '${candidate.itemName}' (${candidate.itemCode}).`,
        });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  // Declare as New Master Item
  const handleDeclareNewItem = async () => {
    if (!currentItem || !batchData) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/item/${currentItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetItemId: null,
          matchStatus: "NEW_ITEM",
        }),
      });

      const data = await res.json();
      if (data.success) {
        await refreshBatch(batchData.id);
        setActionMessage({
          type: "success",
          text: `Marked Item #${currentItem.rowNumber} as a New Inventory Master. Ensure required category is completed.`,
        });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  // Approve & Post Stock IN for Current Item
  const handlePostItem = async () => {
    if (!currentItem || !batchData) return;

    setActionLoading(true);
    setActionMessage(null);

    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/post-item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: currentItem.id,
          confirmNewItem: currentItem.matchStatus === "NEW_ITEM",
          transactionDate: stockInDate,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setActionMessage({
          type: "success",
          text: `${data.message} [Transaction Ref: ${data.transaction.id.slice(0, 8)}] (Stock IN Date: ${stockInDate})`,
        });

        await refreshBatch(batchData.id);

        // Move to next unposted item
        setTimeout(() => {
          if (currentIndex < batchData.items.length - 1) {
            setCurrentIndex((prev) => prev + 1);
          }
        }, 1200);
      } else {
        setActionMessage({ type: "error", text: data.error || "Failed to post Stock IN transaction." });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message || "Failed to post item." });
    } finally {
      setActionLoading(false);
    }
  };

  // Bulk Post All Approved Items After User Confirmation
  const handlePostAllApproved = async () => {
    if (!batchData) return;

    setActionLoading(true);
    setActionMessage(null);
    setConfirmPostAllModalOpen(false);

    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/post-item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postAllApproved: true,
          transactionDate: stockInDate,
          confirmNewItem: true,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setActionMessage({
          type: "success",
          text: `Batch Posting Completed: ${data.postedCount} items posted to stock ledger with Stock IN Date ${stockInDate}.`,
        });
        await refreshBatch(batchData.id);
      } else {
        setActionMessage({
          type: "error",
          text: data.error || (data.errors && data.errors.join("; ")) || "Failed to post all items.",
        });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message || "Failed to post all items." });
    } finally {
      setActionLoading(false);
    }
  };

  // Skip Current Item
  const handleSkipItem = async () => {
    if (!currentItem || !batchData) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/skip-item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: currentItem.id,
          reason: skipReason.trim() || "Skipped by operator",
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSkipModalOpen(false);
        setSkipReason("");
        setActionMessage({
          type: "success",
          text: `Item #${currentItem.rowNumber} skipped. No stock transaction was posted.`,
        });

        await refreshBatch(batchData.id);

        if (currentIndex < batchData.items.length - 1) {
          setCurrentIndex((prev) => prev + 1);
        }
      } else {
        setActionMessage({ type: "error", text: data.error || "Failed to skip item." });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  // Download Batch Report
  const handleDownloadReport = async () => {
    if (!batchData) return;

    try {
      const res = await fetch(`/api/stock/import/batch/${batchData.id}/report`);
      const data = await res.json();

      if (data.success) {
        // Convert to CSV
        const headers = [
          "Row",
          "Material Register Serial Number",
          "Source Ref",
          "Raw Extracted Text",
          "Item Code",
          "Item Name",
          "Category",
          "Quantity",
          "Unit",
          "Location",
          "Status",
          "Match Status",
          "Transaction ID",
          "Balance Before",
          "Balance After",
          "Posted At",
          "Remarks",
        ];

        const csvRows = [headers.map((h) => escapeCsvCell(h)).join(",")];

        data.rows.forEach((r: any) => {
          const rowVals = [
            r.rowNumber,
            escapeCsvCell(r.materialRegisterSerialNo || "", true),
            escapeCsvCell(r.sourceRef || ""),
            escapeCsvCell(r.rawText || ""),
            escapeCsvCell(r.itemCode || ""),
            escapeCsvCell(r.itemName || ""),
            escapeCsvCell(r.category || ""),
            r.quantity || 0,
            escapeCsvCell(r.unit || ""),
            escapeCsvCell(r.location || ""),
            escapeCsvCell(r.status || ""),
            escapeCsvCell(r.matchStatus || ""),
            escapeCsvCell(r.transactionId || ""),
            r.balanceBefore ?? "",
            r.balanceAfter ?? "",
            escapeCsvCell(r.postedAt || ""),
            escapeCsvCell(r.remarks || ""),
          ];
          csvRows.push(rowVals.join(","));
        });

        const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${batchData.batchNumber}_Stock_IN_Report.csv`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Report download failed:", err);
    }
  };

  // Matched candidate details
  let matchedDetails: any = null;
  if (currentItem?.matchedItemDetails) {
    try {
      matchedDetails = JSON.parse(currentItem.matchedItemDetails);
    } catch (e) {
      // ignore
    }
  }

  // Parse validation errors
  let validationErrors: string[] = [];
  if (currentItem?.validationErrors) {
    try {
      validationErrors = JSON.parse(currentItem.validationErrors);
    } catch (e) {
      // ignore
    }
  }

  const totalItems = batchData?.items?.length || 0;
  const postedCount = batchData?.items?.filter((i: any) => i.status === "POSTED").length || 0;
  const skippedCount = batchData?.items?.filter((i: any) => i.status === "SKIPPED").length || 0;
  const progressPercent = totalItems > 0 ? Math.round(((postedCount + skippedCount) / totalItems) * 100) : 0;

  const getMatchedCatalogDisplay = (it: any) => {
    let details: any = null;
    if (it.matchedItemDetails) {
      try {
        details = typeof it.matchedItemDetails === "string" ? JSON.parse(it.matchedItemDetails) : it.matchedItemDetails;
      } catch {}
    }
    if (details?.bestMatch) {
      return (
        <div>
          <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
            {details.bestMatch.itemName}
          </span>
          <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400">
            {details.bestMatch.itemCode}
          </span>
        </div>
      );
    }
    if (it.matchStatus === "NEW_ITEM" || !it.targetItemId) {
      return <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">New Master Item</span>;
    }
    return <span className="text-xs text-slate-400">No match</span>;
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 rounded border border-cyan-300 dark:border-cyan-800">
                CBCMP Substation
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">NTPC Mining Limited (NML)</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              Smart Sequential Stock IN Import
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Guided item-by-item verification, duplicate prevention, and atomic ledger posting.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {batchData && (
              <button
                onClick={handleDownloadReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                Audit Report
              </button>
            )}
            <Link
              href="/stock-in"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              Manual Stock IN
            </Link>
          </div>
        </div>

        {/* STEP 1: Upload Staging Area (When no batch loaded) */}
        {!batchData && (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6 sm:p-8">
            <div className="max-w-xl mx-auto text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                <Upload className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Upload Stock IN Manifest or Receipt
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Supports Excel (.xlsx), CSV (.csv), and scanned/captured images (.jpg, .jpeg, .png) with handwriting OCR.
                </p>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-6 cursor-pointer transition ${
                  file
                    ? "border-cyan-500 bg-cyan-50/30 dark:bg-cyan-950/20"
                    : "border-slate-300 dark:border-slate-700 hover:border-cyan-500 bg-slate-50/50 dark:bg-slate-800/40"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setFile(e.target.files[0]);
                      setUploadError(null);
                    }
                  }}
                />

                {file ? (
                  <div className="flex items-center justify-center gap-3">
                    {file.name.endsWith(".xlsx") || file.name.endsWith(".xls") ? (
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                    ) : file.name.endsWith(".csv") ? (
                      <FileText className="w-8 h-8 text-blue-600" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-purple-600" />
                    )}
                    <div className="text-left">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{file.name}</p>
                      <p className="text-[11px] text-slate-500">{(file.size / 1024).toFixed(1)} KB • Click to choose different file</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Drag and drop your file here, or <span className="text-cyan-600 dark:text-cyan-400 underline">browse</span>
                    </p>
                    <p className="text-[11px] text-slate-400">Excel, CSV, or Image (Max 15MB)</p>
                  </div>
                )}
              </div>

              {/* Multi-Stage Processing Indicator */}
              {uploading && (
                <div className="p-4 bg-cyan-50/60 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 rounded-lg text-left space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-900 dark:text-cyan-200 flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-600" />
                      Stage: <span className="underline">{processingStage}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelProcessing}
                      className="px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                    >
                      Cancel Processing
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {PROCESSING_STAGES.map((st, i) => {
                      const isCurrent = processingStage === st;
                      const isPassed = PROCESSING_STAGES.indexOf(processingStage) > i;
                      return (
                        <span
                          key={st}
                          className={`px-2 py-0.5 rounded font-mono font-medium transition ${
                            isCurrent
                              ? "bg-cyan-600 text-white font-bold ring-2 ring-cyan-400"
                              : isPassed
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {st}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-start justify-between gap-3 text-left">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-semibold block">Processing Failed</span>
                      <span>{uploadError}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFileUpload()}
                    className="px-3 py-1 bg-red-600 text-white rounded text-xs font-semibold hover:bg-red-700 transition flex-shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="pt-2">
                <button
                  onClick={handleFileUpload}
                  disabled={!file || uploading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 transition shadow-sm"
                >
                  {uploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Processing ({processingStage})...
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-4 h-4" />
                      Extract & Begin Sequential Verification
                    </>
                  )}
                </button>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-800 text-left text-[11px] text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Safety Policy & Duplicate Safeguards:</p>
                <p>• Merely uploading a file changes 0 inventory records. All data remains in staging.</p>
                <p>• Every row will be sequentially checked against the existing 87+ Pagar Substation catalog items.</p>
                <p>• Receipts will only increment verified stock after your explicit approval.</p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Guided Sequential Verification Workflow (When Batch Active) */}
        {batchData && (
          <div className="space-y-6">
            {/* Batch Status Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400">
                      {batchData.batchNumber}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                      {batchData.fileName}
                    </span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      {batchData.fileType}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Operator: <strong className="text-slate-700 dark:text-slate-300">{batchData.operatorName}</strong> •{" "}
                    {new Date(batchData.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  {/* Progress Stats */}
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {postedCount} of {totalItems} Posted ({progressPercent}%)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {skippedCount > 0 && `${skippedCount} Skipped • `}
                      {totalItems - postedCount - skippedCount} Remaining
                    </div>
                  </div>

                  <div className="w-32 bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-200 dark:border-slate-700">
                    <div
                      className="bg-cyan-500 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  <button
                    onClick={() => {
                      setBatchData(null);
                      setFile(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    Change Batch
                  </button>
                </div>
              </div>

              {/* Balance Sheet Warning If Applicable */}
              {/* Balance Sheet Warning If Applicable */}
              {batchData.isBalanceSheet && (
                <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <strong className="font-semibold">Stock Balance Sheet Notice:</strong> This document contains stock balances rather than a receipt note. Do not post balances as new stock receipts. If reconciliation is required, review carefully before posting.
                  </div>
                </div>
              )}
            </div>

            {/* Stock IN Date & Batch Posting Control Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-900 dark:text-white">
                      Stock IN Date *
                    </label>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 font-medium">
                      Transaction Date
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Actual physical receipt date. Source of truth for inventory ledger and CSV exports.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={stockInDate}
                  onChange={(e) => setStockInDate(e.target.value)}
                  required
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold shadow-2xs focus:ring-2 focus:ring-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => setConfirmPostAllModalOpen(true)}
                  disabled={actionLoading || postedCount === totalItems}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Post All Approved Items
                </button>
              </div>
            </div>

            {/* Extracted Material Verification Ledger Overview Table */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TableIcon className="w-4 h-4 text-cyan-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Extracted Material Verification Ledger ({totalItems} Rows)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500">
                  Click any row to focus in the sequential verification view below
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/40 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-3 font-semibold">S.No.</th>
                      <th className="p-3 font-semibold">Reg S.No</th>
                      <th className="p-3 font-semibold">Extracted Material</th>
                      <th className="p-3 font-semibold">Specification</th>
                      <th className="p-3 font-semibold text-right">Quantity</th>
                      <th className="p-3 font-semibold">Unit</th>
                      <th className="p-3 font-semibold">Catalog Match</th>
                      <th className="p-3 font-semibold">Confidence</th>
                      <th className="p-3 font-semibold">Status</th>
                      <th className="p-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {batchData.items.map((it: any, idx: number) => {
                      const isCurrent = idx === currentIndex;
                      const confPct = it.ocrConfidence ? Math.round(it.ocrConfidence * 100) : 100;
                      return (
                        <tr
                          key={it.id}
                          onClick={() => setCurrentIndex(idx)}
                          className={`cursor-pointer transition ${
                            isCurrent
                              ? "bg-cyan-50/70 dark:bg-cyan-950/40 border-l-4 border-l-cyan-500"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          }`}
                        >
                          <td className="p-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                            #{it.rowNumber}
                          </td>
                          <td className="p-3 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                            {it.verifiedSerialNo || it.extractedSerialNo || (
                              <span className="text-amber-600 dark:text-amber-400 text-[11px]">Missing</span>
                            )}
                          </td>
                          <td className="p-3 font-medium text-slate-900 dark:text-white">
                            {it.verifiedItemName || it.extractedItemName || "—"}
                          </td>
                          <td className="p-3 text-slate-600 dark:text-slate-400 text-[11px]">
                            {it.verifiedSpecs || it.extractedSpecs || "Standard"}
                          </td>
                          <td className="p-3 text-right font-bold text-cyan-600 dark:text-cyan-400">
                            {it.verifiedQty !== null ? it.verifiedQty : it.extractedQty ?? "—"}
                          </td>
                          <td className="p-3 text-slate-600 dark:text-slate-400">
                            {it.verifiedUnit || it.extractedUnit || "—"}
                          </td>
                          <td className="p-3">{getMatchedCatalogDisplay(it)}</td>
                          <td className="p-3 font-mono text-[11px]">
                            <span
                              className={
                                confPct >= 80 ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold"
                              }
                            >
                              {confPct}%
                            </span>
                          </td>
                          <td className="p-3">
                            {it.status === "POSTED" && (
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                POSTED
                              </span>
                            )}
                            {it.status === "SKIPPED" && (
                              <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400">
                                SKIPPED
                              </span>
                            )}
                            {it.status === "READY_TO_POST" && (
                              <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 border border-cyan-300">
                                READY
                              </span>
                            )}
                            {it.status === "MATCH_CONFIRMATION_REQUIRED" && (
                              <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300">
                                CONFIRM
                              </span>
                            )}
                            {it.status === "MISSING_REQUIRED_DATA" && (
                              <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                                INCOMPLETE
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEdit(it);
                              }}
                              disabled={it.status === "POSTED"}
                              className="px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-40"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stepper Navigation Strip */}
            <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/40 rounded-lg p-2 border border-slate-200 dark:border-slate-800 overflow-x-auto gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 px-2 flex-shrink-0">
                Items ({totalItems}):
              </span>
              <div className="flex items-center gap-1.5">
                {batchData.items.map((it: any, idx: number) => {
                  let badgeStyle = "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600";
                  if (it.status === "POSTED") {
                    badgeStyle = "bg-emerald-500 border-emerald-600 text-white font-bold";
                  } else if (it.status === "SKIPPED") {
                    badgeStyle = "bg-slate-400 border-slate-500 text-white line-through";
                  } else if (it.status === "MISSING_REQUIRED_DATA") {
                    badgeStyle = "bg-amber-100 dark:bg-amber-950 border-amber-400 text-amber-700 dark:text-amber-300";
                  } else if (it.status === "MATCH_CONFIRMATION_REQUIRED") {
                    badgeStyle = "bg-purple-100 dark:bg-purple-950 border-purple-400 text-purple-700 dark:text-purple-300";
                  } else if (it.status === "READY_TO_POST") {
                    badgeStyle = "bg-cyan-100 dark:bg-cyan-950 border-cyan-400 text-cyan-700 dark:text-cyan-300";
                  }

                  const isCurrent = idx === currentIndex;

                  return (
                    <button
                      key={it.id}
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-7 px-2.5 rounded text-xs font-mono border transition flex items-center gap-1 flex-shrink-0 ${badgeStyle} ${
                        isCurrent ? "ring-2 ring-cyan-500 ring-offset-1 font-bold" : "hover:opacity-80"
                      }`}
                      title={`Row #${it.rowNumber}: ${it.verifiedItemName || it.extractedItemName || "Item"}`}
                    >
                      {it.status === "POSTED" && <Check className="w-3 h-3" />}
                      #{it.rowNumber}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Message Banner */}
            {actionMessage && (
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 text-xs transition animate-slide-up ${
                  actionMessage.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                    : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300"
                }`}
              >
                {actionMessage.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                )}
                <div className="font-medium">{actionMessage.text}</div>
              </div>
            )}

            {/* Main Guided Item Card */}
            {currentItem && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                {/* Item Card Header */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-cyan-600 text-white font-mono text-xs font-bold flex items-center justify-center">
                      {currentItem.rowNumber}
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        Item {currentItem.rowNumber} of {totalItems}
                        {currentItem.status === "POSTED" && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded border border-emerald-300">
                            POSTED TO LEDGER
                          </span>
                        )}
                        {currentItem.status === "SKIPPED" && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400 rounded">
                            SKIPPED
                          </span>
                        )}
                        {currentItem.status === "MISSING_REQUIRED_DATA" && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded border border-amber-300">
                            MISSING REQUIRED DATA
                          </span>
                        )}
                        {currentItem.status === "MATCH_CONFIRMATION_REQUIRED" && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 rounded border border-purple-300">
                            MATCH CONFIRMATION REQUIRED
                          </span>
                        )}
                        {currentItem.status === "READY_TO_POST" && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 rounded border border-cyan-300">
                            READY TO POST
                          </span>
                        )}
                      </h2>
                      <p className="text-[11px] text-slate-500">Source: {currentItem.sourceRef || "Extracted Record"}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentItem.ocrConfidence !== null && currentItem.ocrConfidence !== undefined && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                        OCR Confidence: {Math.round(currentItem.ocrConfidence * 100)}%
                      </span>
                    )}

                    <button
                      onClick={() => handleOpenEdit(currentItem)}
                      disabled={currentItem.status === "POSTED"}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                      Edit Details
                    </button>
                  </div>
                </div>

                {/* Validation Alerts If Missing Data */}
                {validationErrors.length > 0 && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      Action Required Before Confirmation:
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px]">
                      {validationErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Grid Comparison: Extracted Source vs Catalog Match */}
                <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 border-b border-slate-200 dark:border-slate-800">
                  {/* Left Column: Original Extracted Data */}
                  <div className="space-y-4 bg-slate-50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/60 pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        1. Extracted Source Information
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">Row #{currentItem.rowNumber}</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[11px] font-semibold">Material Register Serial Number:</span>
                        {currentItem.verifiedSerialNo || currentItem.extractedSerialNo ? (
                          <span className="font-mono font-bold text-xs text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-300 dark:border-cyan-800 inline-block">
                            {currentItem.verifiedSerialNo || currentItem.extractedSerialNo}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 text-xs font-bold bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Missing — Click &quot;Edit Details&quot; to enter from physical register
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[11px]">Original Raw Text:</span>
                        <p className="font-mono bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                          {currentItem.rawText || "N/A"}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-slate-400 block text-[11px]">Extracted Material Name:</span>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {currentItem.extractedItemName || "<None>"}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Extracted Item Code:</span>
                          <p className="font-mono text-slate-800 dark:text-slate-200">
                            {currentItem.extractedItemCode || "Not in source"}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-slate-400 block text-[11px]">Received Quantity:</span>
                          <p className="font-bold text-base text-cyan-600 dark:text-cyan-400">
                            {currentItem.verifiedQty !== null ? currentItem.verifiedQty : currentItem.extractedQty || "—"}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              {currentItem.verifiedUnit || currentItem.extractedUnit || ""}
                            </span>
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Specifications / Rating:</span>
                          <p className="text-slate-700 dark:text-slate-300">
                            {currentItem.verifiedSpecs || currentItem.extractedSpecs || "Standard"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Catalog Matching & Duplicate Prevention */}
                  <div className="space-y-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/60 pb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        2. Existing Inventory Match & Projection
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                          currentItem.matchStatus === "EXACT_CODE" || currentItem.matchStatus === "EXACT_NAME"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : currentItem.matchStatus === "NEW_ITEM"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                            : "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                        }`}
                      >
                        {currentItem.matchStatus}
                      </span>
                    </div>

                    {matchedDetails?.bestMatch ? (
                      <div className="space-y-3 text-xs">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700/60 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {matchedDetails.bestMatch.itemName}
                            </span>
                            <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold">
                              {matchedDetails.bestMatch.itemCode}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Category: {matchedDetails.bestMatch.category} • Location: {matchedDetails.bestMatch.location}
                          </p>
                        </div>

                        {/* Stock Balance Projection Calculation */}
                        <div className="p-3 bg-cyan-50/50 dark:bg-cyan-950/20 rounded-lg border border-cyan-200 dark:border-cyan-800/60">
                          <span className="text-[11px] font-semibold text-cyan-900 dark:text-cyan-300 block mb-1">
                            Stock Balance Projection (Atomic Addition):
                          </span>
                          <div className="flex items-center justify-between text-xs">
                            <div>
                              <span className="text-slate-400 text-[10px] block">Current Stock:</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                {matchedDetails.bestMatch.quantity} {matchedDetails.bestMatch.unit}
                              </span>
                            </div>
                            <span className="text-slate-400 font-bold">+</span>
                            <div>
                              <span className="text-slate-400 text-[10px] block">New Inward:</span>
                              <span className="font-bold text-cyan-600 dark:text-cyan-400">
                                {currentItem.verifiedQty || currentItem.extractedQty || 0} {matchedDetails.bestMatch.unit}
                              </span>
                            </div>
                            <span className="text-slate-400 font-bold">=</span>
                            <div>
                              <span className="text-slate-400 text-[10px] block">Projected Balance:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                                {matchedDetails.bestMatch.quantity + (currentItem.verifiedQty || currentItem.extractedQty || 0)}{" "}
                                {matchedDetails.bestMatch.unit}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Warnings if specification conflict exists */}
                        {matchedDetails.bestMatch.specMismatchWarning && (
                          <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded text-[11px] text-red-700 dark:text-red-300">
                            <strong>Notice:</strong> {matchedDetails.bestMatch.specMismatchWarning}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 text-xs">
                        <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-300">
                          <p className="font-semibold">New Inventory Item Master</p>
                          <p className="text-[11px] mt-0.5">
                            No duplicate found in the existing catalog. A new item master record will be generated in category:{" "}
                            <strong>{currentItem.verifiedCategory || "Select Category"}</strong>.
                          </p>
                        </div>

                        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700/60 text-xs">
                          <span className="text-slate-400 text-[11px] block">Opening Receipt Quantity:</span>
                          <span className="font-bold text-cyan-600 text-base">
                            {currentItem.verifiedQty || currentItem.extractedQty || 0}{" "}
                            {currentItem.verifiedUnit || currentItem.extractedUnit || "Units"}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Multiple Candidates Selection If Ambiguous */}
                    {matchedDetails?.candidates && matchedDetails.candidates.length > 1 && (
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                          Other Catalog Matches (Click to Select):
                        </span>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {matchedDetails.candidates.map((cand: any) => (
                            <div
                              key={cand.id}
                              onClick={() => handleSelectCandidate(cand)}
                              className="p-2 rounded border border-slate-200 dark:border-slate-700 hover:border-cyan-500 hover:bg-cyan-50/20 dark:hover:bg-cyan-950/20 cursor-pointer transition flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{cand.itemName}</span>
                                <span className="text-[11px] text-slate-500 block">
                                  {cand.itemCode} • {cand.category} • {cand.quantity} {cand.unit}
                                </span>
                              </div>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600">
                                {Math.round(cand.confidence * 100)}% match
                              </span>
                            </div>
                          ))}
                        </div>
                        <button
                          onClick={handleDeclareNewItem}
                          className="text-[11px] text-cyan-600 hover:underline font-medium"
                        >
                          None of these match: treat as genuinely new material
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                      disabled={currentIndex === 0}
                      className="px-3 py-1.5 rounded text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                    >
                      Previous Item
                    </button>
                    <button
                      onClick={() => setCurrentIndex((prev) => Math.min(totalItems - 1, prev + 1))}
                      disabled={currentIndex === totalItems - 1}
                      className="px-3 py-1.5 rounded text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                    >
                      Next Item
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentItem.status !== "POSTED" && (
                      <>
                        <button
                          onClick={() => setSkipModalOpen(true)}
                          disabled={actionLoading}
                          className="px-3 py-1.5 rounded text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                        >
                          Skip Item
                        </button>

                        <button
                          onClick={handlePostItem}
                          disabled={actionLoading || validationErrors.length > 0}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 transition shadow-sm"
                        >
                          {actionLoading ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Verifying & Posting...
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Approve & Post Stock IN
                            </>
                          )}
                        </button>
                      </>
                    )}

                    {currentItem.status === "POSTED" && (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Receipt Posted (Tx: {currentItem.transactionId?.slice(0, 8)})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODAL 1: Edit & Complete Missing Data */}
        {editingItem && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-cyan-600" />
                  Edit & Verify Item #{editingItem.rowNumber}
                </h3>
                <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1 font-bold flex items-center justify-between">
                    <span>Material Register Serial Number *</span>
                    <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-normal">From physical register</span>
                  </label>
                  <input
                    type="text"
                    value={editForm.verifiedSerialNo || ""}
                    onChange={(e) => setEditForm({ ...editForm, verifiedSerialNo: e.target.value })}
                    placeholder="Enter serial number from Material Register (e.g. 001, 125/A, MR-026)"
                    className="w-full px-3 py-2 rounded border border-cyan-500 dark:border-cyan-500/60 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-xs focus:ring-2 focus:ring-cyan-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Preserves exact entered format including leading zeros, hyphens, and slashes.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Material Name *</label>
                  <input
                    type="text"
                    value={editForm.verifiedItemName}
                    onChange={(e) => setEditForm({ ...editForm, verifiedItemName: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Received Quantity *</label>
                    <input
                      type="number"
                      step="any"
                      value={editForm.verifiedQty}
                      onChange={(e) => setEditForm({ ...editForm, verifiedQty: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      placeholder="e.g. 10"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Unit *</label>
                    <select
                      value={editForm.verifiedUnit}
                      onChange={(e) => setEditForm({ ...editForm, verifiedUnit: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.name}>
                          {u.name} ({u.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Category *</label>
                    <SearchableSelect
                      options={categories.map((c) => ({ label: c.name, value: c.name }))}
                      value={editForm.verifiedCategory}
                      onChange={(val) => setEditForm({ ...editForm, verifiedCategory: val })}
                      placeholder="Select Category"
                      searchPlaceholder="Search category..."
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Store Location *</label>
                    <input
                      type="text"
                      value={editForm.verifiedLocation}
                      onChange={(e) => setEditForm({ ...editForm, verifiedLocation: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Specifications / Ratings</label>
                  <input
                    type="text"
                    value={editForm.verifiedSpecs}
                    onChange={(e) => setEditForm({ ...editForm, verifiedSpecs: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder="e.g. 25 sqmm, 4 Core, 11kV"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">PO / Voucher Reference Number</label>
                  <input
                    type="text"
                    value={editForm.referenceNumber}
                    onChange={(e) => setEditForm({ ...editForm, referenceNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder="Optional PO or GRN number"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => setEditingItem(null)}
                  className="px-3 py-1.5 rounded text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 transition"
                >
                  Save & Revalidate
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: Skip Item Confirmation */}
        {skipModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-5 shadow-xl space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Skip Item #{currentItem?.rowNumber}?
              </h3>
              <p className="text-xs text-slate-500">
                This item will not be posted to the inventory ledger. It will remain in the batch audit report as skipped.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Skipping:
                </label>
                <input
                  type="text"
                  value={skipReason}
                  onChange={(e) => setSkipReason(e.target.value)}
                  placeholder="e.g. Material damaged, duplicate invoice row"
                  className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => setSkipModalOpen(false)}
                  className="px-3 py-1.5 rounded text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                >
                  Back
                </button>
                <button
                  onClick={handleSkipItem}
                  disabled={actionLoading}
                  className="px-3 py-1.5 rounded text-xs font-semibold text-white bg-slate-700 hover:bg-slate-800"
                >
                  Confirm Skip
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: Final Confirmation Summary Before Batch Stock IN Posting */}
        {confirmPostAllModalOpen && batchData && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Final Confirmation: Post Approved Stock IN to Ledger
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Batch #{batchData.batchNumber} • {batchData.fileName}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setConfirmPostAllModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Summary Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] text-slate-500 block">Total Rows</span>
                  <span className="text-base font-bold text-slate-800 dark:text-slate-100">{totalItems}</span>
                </div>
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg border border-emerald-200 dark:border-emerald-800">
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-300 block">Catalog Matches</span>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                    {batchData.items.filter((i: any) => i.targetItemId).length}
                  </span>
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-800">
                  <span className="text-[11px] text-blue-700 dark:text-blue-300 block">New Masters</span>
                  <span className="text-base font-bold text-blue-600 dark:text-blue-400">
                    {batchData.items.filter((i: any) => !i.targetItemId && i.status !== "SKIPPED").length}
                  </span>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800">
                  <span className="text-[11px] text-amber-700 dark:text-amber-300 block">Missing Data</span>
                  <span className="text-base font-bold text-amber-600 dark:text-amber-400">
                    {batchData.items.filter((i: any) => i.status === "MISSING_REQUIRED_DATA").length}
                  </span>
                </div>
              </div>

              {/* Transaction Date Reminder */}
              <div className="p-3.5 bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 rounded-lg text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-cyan-600" />
                    Transaction Date to be Recorded:
                  </span>
                  <span className="font-mono font-bold text-cyan-800 dark:text-cyan-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-cyan-300">
                    {stockInDate}
                  </span>
                </div>
                <p className="text-[11px] text-cyan-800/80 dark:text-cyan-300/80">
                  This date is the operator-verified receipt date and will be written to the stock ledger and CSV reports as the transaction date.
                </p>
              </div>

              {/* Items to Post Preview Table */}
              <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                <table className="w-full border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 sticky top-0 text-[11px]">
                    <tr>
                      <th className="p-2 text-left">#</th>
                      <th className="p-2 text-left">Reg S.No</th>
                      <th className="p-2 text-left">Material</th>
                      <th className="p-2 text-right">Qty</th>
                      <th className="p-2 text-left">Unit</th>
                      <th className="p-2 text-left">Posting Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {batchData.items
                      .filter((i: any) => i.status !== "POSTED" && i.status !== "SKIPPED")
                      .map((it: any) => (
                        <tr key={it.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="p-2 font-mono text-[11px] font-semibold">{it.rowNumber}</td>
                          <td className="p-2 font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-400">
                            {it.verifiedSerialNo || it.extractedSerialNo || (
                              <span className="text-red-500 font-normal">Missing</span>
                            )}
                          </td>
                          <td className="p-2 font-medium text-slate-800 dark:text-slate-200">
                            {it.verifiedItemName || it.extractedItemName}
                          </td>
                          <td className="p-2 text-right font-bold text-cyan-600">
                            {it.verifiedQty ?? it.extractedQty}
                          </td>
                          <td className="p-2 text-slate-500">{it.verifiedUnit || it.extractedUnit}</td>
                          <td className="p-2 text-[11px]">
                            {it.targetItemId ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                Increment Existing ({it.verifiedItemCode || "Code"})
                              </span>
                            ) : (
                              <span className="text-blue-700 dark:text-blue-400 font-semibold">
                                Create New Master Item
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setConfirmPostAllModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePostAllApproved}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
                >
                  {actionLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Posting to Ledger...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm & Post Stock IN
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
