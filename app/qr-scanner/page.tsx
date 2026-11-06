"use client";

import React, { useState, useEffect, useRef } from "react";
import AppShell from "@/components/layout/AppShell";
import {
  QrCode,
  Search,
  Camera,
  Upload,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Video,
  VideoOff,
  FileImage,
  Package,
  Layers,
  Sliders,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

export default function QRScannerPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);

  const [activeTab, setActiveTab] = useState<"camera" | "upload">("camera");
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [scannedItem, setScannedItem] = useState<any>(null);
  const [fetchingItem, setFetchingItem] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [fileScanError, setFileScanError] = useState<string | null>(null);

  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);

  // Play audio beep on successful scan
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      // AudioContext warning catch
    }
  };

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (data.success) setSession(data.user);
      } catch (e) {}
    }
    loadSession();
  }, []);

  // Handle camera scanning startup
  const startCameraScanner = async (cameraId?: string) => {
    setCameraError(null);
    try {
      if (!html5QrcodeRef.current) {
        html5QrcodeRef.current = new Html5Qrcode("reader-container", {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.DATA_MATRIX,
          ],
          verbose: false,
        });
      }

      const qrcode = html5QrcodeRef.current;
      if (qrcode.isScanning) {
        await qrcode.stop();
      }

      const devices = await Html5Qrcode.getCameras();
      if (devices && devices.length > 0) {
        setCameras(devices);
        const targetCamId = cameraId || selectedCameraId || devices[0].id;
        setSelectedCameraId(targetCamId);

        await qrcode.start(
          targetCamId,
          {
            fps: 15,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
              return {
                width: Math.floor(minEdge * 0.75),
                height: Math.floor(minEdge * 0.75),
              };
            },
            aspectRatio: 1.333333,
          },
          (decodedText) => {
            handleScanSuccess(decodedText);
          },
          (errorMessage) => {
            // Frame scan loop
          }
        );
        setIsScanning(true);
      } else {
        setCameraError("No camera input devices detected. Please ensure a camera is connected.");
      }
    } catch (err: any) {
      console.error("Camera scanner error:", err);
      setIsScanning(false);
      setCameraError(
        err?.message || "Failed to start camera. Please ensure camera permissions are granted in your browser."
      );
    }
  };

  const stopCameraScanner = async () => {
    if (html5QrcodeRef.current && html5QrcodeRef.current.isScanning) {
      try {
        await html5QrcodeRef.current.stop();
        setIsScanning(false);
      } catch (e) {
        console.error("Error stopping camera scanner", e);
      }
    }
  };

  useEffect(() => {
    if (activeTab === "camera" && !scannedItem && !fetchingItem) {
      const timer = setTimeout(() => {
        startCameraScanner();
      }, 100);
      return () => clearTimeout(timer);
    } else {
      stopCameraScanner();
    }

    return () => {
      stopCameraScanner();
    };
  }, [activeTab, scannedItem]);

  const handleScanSuccess = async (decodedText: string) => {
    playBeep();
    let itemCode = decodedText.trim();
    if (itemCode.includes("/inventory/")) {
      const parts = itemCode.split("/inventory/");
      itemCode = parts[parts.length - 1];
    }

    setScannedResult(itemCode);
    stopCameraScanner();
    setFetchingItem(true);
    setFetchError(null);
    setScannedItem(null);

    try {
      const res = await fetch(`/api/items/${encodeURIComponent(itemCode)}`);
      const data = await res.json();
      if (data.success && data.data) {
        setScannedItem(data.data);
      } else {
        setFetchError(data.error || `Material item [${itemCode}] not found in inventory database.`);
      }
    } catch (e: any) {
      setFetchError(e.message || "Failed to retrieve item specifications.");
    } finally {
      setFetchingItem(false);
    }
  };

  const resetScan = () => {
    setScannedResult(null);
    setScannedItem(null);
    setFetchError(null);
    setFetchingItem(false);
    if (activeTab === "camera") {
      startCameraScanner();
    }
  };

  // Handle file upload scanning
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileScanError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    try {
      const html5Qrcode = new Html5Qrcode("file-reader-hidden");
      const decodedText = await html5Qrcode.scanFile(file, true);
      html5Qrcode.clear();
      handleScanSuccess(decodedText);
    } catch (err: any) {
      setFileScanError("No valid QR Code or Barcode detected in the uploaded image. Try a clearer photo.");
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    if (!manualCode.trim()) {
      setSearchError("Please enter an Item Code or Barcode.");
      return;
    }
    handleScanSuccess(manualCode.trim());
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "IN_STOCK":
        return <span className="px-2.5 py-1 text-xs font-bold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-300">IN STOCK</span>;
      case "LOW_STOCK":
        return <span className="px-2.5 py-1 text-xs font-bold bg-amber-100 text-amber-800 rounded-full border border-amber-300">LOW STOCK</span>;
      case "OUT_OF_STOCK":
        return <span className="px-2.5 py-1 text-xs font-bold bg-red-100 text-red-800 rounded-full border border-red-300">OUT OF STOCK</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-bold bg-slate-100 text-slate-700 rounded-full">{status}</span>;
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
            Live Camera QR Code & Barcode Scanner
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Scan physical item QR labels or barcodes using your camera, upload an image file, or enter material code manually to inspect full technical specifications and stock balance.
          </p>
        </div>

        {/* Hidden File Reader target */}
        <div id="file-reader-hidden" className="hidden"></div>

        {/* Scanned Material Details Card Inspector */}
        {(fetchingItem || scannedItem || fetchError) && (
          <div className="bg-white dark:bg-slate-900 rounded-xl border-2 border-cyan-500 shadow-xl overflow-hidden p-6 space-y-5 animate-fadeIn">
            {fetchingItem ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                <span className="font-semibold text-slate-700 dark:text-slate-300">Fetching technical specifications & live stock balance for [{scannedResult}]...</span>
              </div>
            ) : fetchError ? (
              <div className="space-y-4 text-center py-4">
                <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-800 dark:text-red-300 font-semibold flex items-center justify-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-600" />
                  <span>× INVALID / UNKNOWN CODE — {fetchError}</span>
                </div>
                <button
                  onClick={resetScan}
                  className="px-4 py-2 bg-slate-900 dark:bg-slate-800 text-white rounded-md text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 scada-btn-press"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Scan Another Item
                </button>
              </div>
            ) : scannedItem ? (
              <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[11px] font-extrabold rounded-full flex items-center gap-1 border border-emerald-300 dark:border-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ✓ MATERIAL IDENTIFIED
                      </span>
                      <span className="text-xs font-mono font-bold bg-slate-900 dark:bg-slate-800 text-white px-2 py-0.5 rounded">
                        {scannedItem.itemCode}
                      </span>
                      {scannedItem.materialRegisterSerialNo ? (
                        <span className="text-xs font-mono font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40 px-2 py-0.5 rounded">
                          Reg Sr: {scannedItem.materialRegisterSerialNo}
                        </span>
                      ) : (
                        <span className="text-xs font-mono font-bold bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/40 px-2 py-0.5 rounded">
                          Missing Reg. Sr. No.
                        </span>
                      )}
                      {getStatusBadge(scannedItem.status)}
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{scannedItem.itemName}</h2>
                  </div>
                  <button
                    onClick={resetScan}
                    className="px-3.5 py-2 rounded-md text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 flex items-center gap-1.5 self-start sm:self-auto transition-colors scada-btn-press"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Scan Next Item
                  </button>
                </div>

                {/* Stock & Storage Quick Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Material Register Serial No.</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-amber-200 text-sm block">
                      {scannedItem.materialRegisterSerialNo || <span className="text-red-500 dark:text-red-400 text-xs italic">Missing — Required</span>}
                    </span>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Available Stock</span>
                    <div className="text-2xl font-black text-slate-900 dark:text-white">
                      {scannedItem.quantity} <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{scannedItem.unit}</span>
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Storage Location</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm block">{scannedItem.location}</span>
                    {scannedItem.subLocation && (
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">Sub-loc: {scannedItem.subLocation}</span>
                    )}
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Min / Max Thresholds</span>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">Min: <span className="font-bold text-slate-900 dark:text-white">{scannedItem.minimumStock}</span> {scannedItem.unit}</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">Max: <span className="font-bold text-slate-900 dark:text-white">{scannedItem.maximumStock || "N/A"}</span> {scannedItem.unit}</div>
                  </div>
                </div>

                {/* Electrical Classification Path */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" /> Electrical Classification Path
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {[scannedItem.category, scannedItem.category1, scannedItem.category2, scannedItem.category3, scannedItem.category4, scannedItem.category5]
                      .filter(Boolean)
                      .map((cat: string, idx: number) => (
                        <React.Fragment key={idx}>
                          {idx > 0 && <span className="text-slate-400 font-bold text-xs">›</span>}
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {cat}
                          </span>
                        </React.Fragment>
                      ))}
                  </div>
                </div>

                {/* Dynamic Specifications */}
                {scannedItem.specifications && scannedItem.specifications.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" /> Dynamic Technical Specifications
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {scannedItem.specifications.map((spec: any) => (
                        <div key={spec.id} className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-800 flex justify-between items-center">
                          <span className="font-medium text-slate-600 dark:text-slate-400">{spec.specificationDefinition?.label || spec.specificationDefinition?.name}</span>
                          <span className="font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">{spec.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Description */}
                {scannedItem.description && (
                  <div className="text-xs space-y-1">
                    <span className="font-bold text-slate-500 dark:text-slate-400 uppercase text-[10px]">Description</span>
                    <p className="text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded border border-slate-200 dark:border-slate-800">{scannedItem.description}</p>
                  </div>
                )}

                {/* Quick Actions Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Link
                    href={`/inventory/${scannedItem.itemCode}`}
                    className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold rounded-md flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Full Material Page
                  </Link>
                  {session?.role !== "VIEWER" && (
                    <>
                      <Link
                        href={`/stock-in?itemCode=${scannedItem.itemCode}`}
                        className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold rounded-md flex items-center gap-1.5 shadow-2xs transition-colors"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" /> Stock IN
                      </Link>
                      <Link
                        href={`/stock-out?itemCode=${scannedItem.itemCode}`}
                        className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-md flex items-center gap-1.5 shadow-2xs transition-colors"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" /> Stock OUT
                      </Link>
                    </>
                  )}
                  <Link
                    href={`/generate-label?itemCode=${scannedItem.itemCode}`}
                    className="px-3.5 py-2 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-xs font-bold rounded-md flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Store Label
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* Scanner Container Card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {/* Mode Tabs */}
          <div className="bg-slate-100 dark:bg-slate-800/80 p-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <button
              onClick={() => {
                setScannedItem(null);
                setScannedResult(null);
                setActiveTab("camera");
              }}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === "camera"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Camera className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Live Camera Stream</span>
            </button>
            <button
              onClick={() => {
                setScannedItem(null);
                setScannedResult(null);
                setActiveTab("upload");
              }}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === "upload"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Upload className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>Upload Image File</span>
            </button>
          </div>

          <div className="p-6">
            {activeTab === "camera" && (
              <div className="space-y-4">
                {/* Camera Control Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    {isScanning ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    )}
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {isScanning ? "Live Camera Scanner Active" : "Scanner Ready"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {cameras.length > 1 && (
                      <select
                        value={selectedCameraId}
                        onChange={(e) => {
                          setSelectedCameraId(e.target.value);
                          startCameraScanner(e.target.value);
                        }}
                        className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 font-medium focus:ring-2 focus:ring-cyan-500"
                      >
                        {cameras.map((cam) => (
                          <option key={cam.id} value={cam.id} className="bg-white dark:bg-slate-900">
                            {cam.label || `Camera ${cam.id.slice(0, 5)}...`}
                          </option>
                        ))}
                      </select>
                    )}

                    {isScanning ? (
                      <button
                        onClick={stopCameraScanner}
                        className="px-3 py-1 bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded text-xs font-semibold hover:bg-amber-200 flex items-center gap-1.5"
                      >
                        <VideoOff className="w-3.5 h-3.5" /> Pause Camera
                      </button>
                    ) : (
                      <button
                        onClick={() => startCameraScanner()}
                        className="px-3 py-1 bg-cyan-600 text-white rounded text-xs font-semibold hover:bg-cyan-700 flex items-center gap-1.5 shadow-2xs"
                      >
                        <Video className="w-3.5 h-3.5" /> Start Camera
                      </button>
                    )}
                  </div>
                </div>

                {/* Camera Access Warning */}
                {cameraError && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg text-xs text-amber-900 dark:text-amber-300 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Camera Access Notice
                    </div>
                    <p>{cameraError}</p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-400">
                      If browser camera permissions are disabled, please click allow or use the <strong>Upload Image File</strong> tab or <strong>Manual Search</strong>.
                    </p>
                    <button
                      onClick={() => startCameraScanner()}
                      className="px-3 py-1.5 bg-cyan-600 text-white font-bold rounded text-xs hover:bg-cyan-700 inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Retry Camera Access
                    </button>
                  </div>
                )}

                {/* Video Container Element with Technical Laser Scanline Overlay */}
                <div className="relative w-full bg-slate-900 rounded-xl overflow-hidden min-h-[300px] flex items-center justify-center border-2 border-slate-800">
                  {isScanning && (
                    <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#06b6d4] animate-laser-scan z-10 pointer-events-none" />
                  )}
                  <div id="reader-container" className="w-full"></div>
                </div>
              </div>
            )}

            {activeTab === "upload" && (
              <div className="space-y-4">
                {fileScanError && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                    <span>{fileScanError}</span>
                  </div>
                )}

                <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-cyan-500 rounded-xl p-8 text-center space-y-3 bg-slate-50 dark:bg-slate-800/40 transition-colors">
                  <FileImage className="w-10 h-10 text-cyan-600 dark:text-cyan-400 mx-auto" />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Choose or Drag Barcode / QR Image</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Upload JPG, PNG, or WEBP image containing QR code or Barcode</p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-md shadow-xs cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>Browse Image File</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Manual Code Search Fallback */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2">
            <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> Manual Item Code or Barcode Fallback
          </div>

          {searchError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
              <span>{searchError}</span>
            </div>
          )}

          <form onSubmit={handleManualSearch} className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. NML-ELE-00001 or Scanned Barcode"
              className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-cyan-500"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-md shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <span>Search Specs</span> <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
