"use client";

import React, { useState, useMemo } from "react";
import SearchableSelect, { OptionItem } from "@/components/ui/SearchableSelect";
import CascadingCategoryFilter, {
  CategoryFilterValues,
  initialCategoryFilterValues,
} from "@/components/classification/CascadingCategoryFilter";
import {
  Filter,
  RotateCcw,
  Search,
  Package,
  Layers,
  MapPin,
  Barcode,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  X,
  Camera,
} from "lucide-react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

interface Props {
  items: any[];
  selectedItemCode: string;
  onSelect: (itemCode: string) => void;
  loading?: boolean;
  label?: string;
  required?: boolean;
  showStockStatus?: boolean;
  disableOutOfStock?: boolean;
}

export default function EfficientMaterialSelector({
  items,
  selectedItemCode,
  onSelect,
  loading = false,
  label = "SELECT MATERIAL",
  required = true,
  showStockStatus = true,
  disableOutOfStock = false,
}: Props) {
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [categoryFilters, setCategoryFilters] = useState<CategoryFilterValues>(initialCategoryFilterValues);
  const [directBarcodeQuery, setDirectBarcodeQuery] = useState("");
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);

  // Check if any category filter is currently active
  const isFilterActive = useMemo(() => {
    return Object.values(categoryFilters).some((val) => val && val.trim() !== "");
  }, [categoryFilters]);

  // Filter items by category cascade
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (categoryFilters.category && item.category !== categoryFilters.category) return false;
      if (categoryFilters.category1 && item.category1 !== categoryFilters.category1) return false;
      if (categoryFilters.category2 && item.category2 !== categoryFilters.category2) return false;
      if (categoryFilters.category3 && item.category3 !== categoryFilters.category3) return false;
      if (categoryFilters.category4 && item.category4 !== categoryFilters.category4) return false;
      if (categoryFilters.category5 && item.category5 !== categoryFilters.category5) return false;
      return true;
    });
  }, [items, categoryFilters]);

  // Format options for SearchableSelect
  const dropdownOptions: OptionItem[] = useMemo(() => {
    return filteredItems.map((item) => {
      const isOut = item.quantity === 0;
      const regPart = item.materialRegisterSerialNo ? ` [Reg Sr: ${item.materialRegisterSerialNo}]` : "";
      const displayLabel = `[${item.itemCode}]${regPart} ${item.itemName} — (${item.category || "General"}) — ${
        item.location ? `${item.location} • ` : ""
      }Qty: ${item.quantity} ${item.unit}${isOut ? " [OUT OF STOCK]" : ""}`;

      return {
        label: displayLabel,
        value: item.itemCode,
      };
    });
  }, [filteredItems]);

  // Active selected item details object
  const selectedItem = useMemo(() => {
    return items.find((i) => i.itemCode === selectedItemCode);
  }, [items, selectedItemCode]);

  // Direct Barcode, Material Register Serial No, or Item Code search handler
  const handleDirectBarcodeSubmit = () => {
    if (!directBarcodeQuery.trim()) return;
    const query = directBarcodeQuery.trim().toLowerCase();

    // Match exact itemCode or materialRegisterSerialNo or barcode or partial match
    const match = items.find(
      (i) =>
        i.itemCode.toLowerCase() === query ||
        (i.materialRegisterSerialNo && i.materialRegisterSerialNo.toLowerCase() === query) ||
        (i.barcode && i.barcode.toLowerCase() === query) ||
        i.itemName.toLowerCase().includes(query)
    );

    if (match) {
      onSelect(match.itemCode);
      setDirectBarcodeQuery("");
    } else {
      alert(`No material found matching barcode or code '${directBarcodeQuery}'`);
    }
  };

  // Quick Camera Scanner Modal
  const startModalScanner = async () => {
    setScannerError(null);
    setScanModalOpen(true);
    setTimeout(async () => {
      try {
        const html5Qrcode = new Html5Qrcode("modal-reader-container", {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
          ],
          verbose: false,
        });

        const devices = await Html5Qrcode.getCameras();
        if (devices && devices.length > 0) {
          await html5Qrcode.start(
            devices[0].id,
            { fps: 15, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
              let code = decodedText.trim();
              if (code.includes("/inventory/")) {
                const parts = code.split("/inventory/");
                code = parts[parts.length - 1];
              }
              const match = items.find(
                (i) => i.itemCode === code || i.barcode === code || i.id === code
              );
              if (match) {
                onSelect(match.itemCode);
              } else {
                onSelect(code);
              }
              html5Qrcode.stop().catch(() => {});
              setScanModalOpen(false);
            },
            () => {}
          );
        } else {
          setScannerError("No video camera detected.");
        }
      } catch (err: any) {
        setScannerError(err.message || "Failed to start camera scanner.");
      }
    }, 150);
  };

  const resetFilters = () => {
    setCategoryFilters(initialCategoryFilterValues);
  };

  const getStatusBadge = (status: string, qty: number) => {
    if (qty === 0 || status === "OUT_OF_STOCK") {
      return (
        <span className="px-2 py-0.5 text-[10px] font-extrabold bg-red-100 text-red-800 rounded border border-red-300">
          OUT OF STOCK
        </span>
      );
    }
    if (status === "LOW_STOCK") {
      return (
        <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-100 text-amber-800 rounded border border-amber-300">
          LOW STOCK
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 rounded border border-emerald-300">
        IN STOCK
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Header Label & Filter Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
          <Package className="w-4 h-4 text-cyan-600" />
          <span>{label}</span>
          {required && <span className="text-red-500">*</span>}
        </label>

        <div className="flex items-center gap-2">
          {/* Quick Barcode Scanner Button */}
          <button
            type="button"
            onClick={startModalScanner}
            className="px-2.5 py-1 text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100 transition-colors flex items-center gap-1 shadow-2xs"
            title="Scan QR/Barcode label using camera"
          >
            <Camera className="w-3.5 h-3.5 text-purple-600" />
            <span className="hidden sm:inline">Scan Label</span>
          </button>

          {/* Filter Toggle */}
          <button
            type="button"
            onClick={() => setShowCategoryFilter(!showCategoryFilter)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors flex items-center gap-1.5 shadow-2xs ${
              showCategoryFilter || isFilterActive
                ? "bg-cyan-50 text-cyan-800 border-cyan-300"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Category Filter</span>
            {isFilterActive && (
              <span className="w-2 h-2 rounded-full bg-cyan-600 animate-ping"></span>
            )}
          </button>

          {isFilterActive && (
            <button
              type="button"
              onClick={resetFilters}
              className="p-1 text-xs text-slate-500 hover:text-slate-900 transition-colors"
              title="Reset Category Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Cascading Category Filter Collapsible Panel */}
      {(showCategoryFilter || isFilterActive) && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-600" /> Narrow Down Stock by Electrical Hierarchy
            </span>
            <div className="text-[11px] text-slate-500 font-medium">
              Showing <strong className="text-slate-900">{filteredItems.length}</strong> of {items.length} materials
            </div>
          </div>

          <CascadingCategoryFilter
            value={categoryFilters}
            onChange={(updated) => setCategoryFilters(updated)}
            compact
          />
        </div>
      )}

      {/* Main Material Combobox & Quick Barcode Reader Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {/* Combobox (3 cols) */}
        <div className="md:col-span-3">
          {loading ? (
            <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-500 flex items-center gap-2">
              <div className="w-3.5 h-3.5 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
              <span>Loading materials catalog...</span>
            </div>
          ) : (
            <SearchableSelect
              options={dropdownOptions}
              value={selectedItemCode}
              onChange={(val) => onSelect(val)}
              placeholder={`Search among ${filteredItems.length} electrical materials (e.g. 33 KV, Cable, NML-ELE-00001)...`}
              clearable={!!selectedItemCode}
            />
          )}
        </div>

        {/* Quick Barcode Scanner Input (1 col) */}
        <div className="relative flex items-center">
          <Barcode className="w-4 h-4 text-slate-400 absolute left-2.5" />
          <input
            type="text"
            value={directBarcodeQuery}
            onChange={(e) => setDirectBarcodeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleDirectBarcodeSubmit();
              }
            }}
            placeholder="Scan Barcode / Code"
            className="w-full bg-slate-50 border border-slate-300 rounded-md pl-8 pr-2 py-2 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-cyan-500"
            title="Scan with handheld laser barcode reader or type item code and press Enter"
          />
        </div>
      </div>

      {/* Active Selected Material Card */}
      {selectedItem && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                {selectedItem.itemCode}
              </span>
              <h3 className="font-bold text-slate-900 text-sm">{selectedItem.itemName}</h3>
            </div>
            <div>{getStatusBadge(selectedItem.status, selectedItem.quantity)}</div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-slate-600">
            <div>
              <span className="text-slate-500 font-medium block">Material Register Sr.</span>
              {selectedItem.materialRegisterSerialNo ? (
                <span className="font-mono font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-1.5 py-0.5 rounded inline-block">
                  {selectedItem.materialRegisterSerialNo}
                </span>
              ) : (
                <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold inline-block">
                  Missing Sr.
                </span>
              )}
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Category Path</span>
              <span className="font-semibold text-slate-800 truncate block">
                {[selectedItem.category, selectedItem.category1, selectedItem.category2]
                  .filter(Boolean)
                  .join(" › ")}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Current Available Stock</span>
              <span className="font-extrabold text-cyan-700 text-sm">
                {selectedItem.quantity} <span className="text-xs font-normal text-slate-600">{selectedItem.unit}</span>
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Storage Location</span>
              <span className="font-semibold text-slate-800 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-cyan-600" /> {selectedItem.location || "Main Store"}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Min/Max Threshold</span>
              <span className="font-semibold text-slate-800">
                Min: {selectedItem.minimumStock} • Max: {selectedItem.maximumStock || "∞"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Mini Scanner Modal */}
      {scanModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200 relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-cyan-600" /> Quick Barcode & QR Scanner
              </span>
              <button
                onClick={() => setScanModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {scannerError ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                {scannerError}
              </div>
            ) : (
              <div className="bg-slate-900 rounded-lg overflow-hidden min-h-[250px] flex items-center justify-center">
                <div id="modal-reader-container" className="w-full"></div>
              </div>
            )}

            <p className="text-[11px] text-slate-500 text-center">
              Align material QR code or Barcode within the camera box to select automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
