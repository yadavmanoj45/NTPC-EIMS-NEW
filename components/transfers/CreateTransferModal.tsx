"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, ArrowRightLeft, AlertCircle, Package } from "lucide-react";
import EfficientMaterialSelector from "@/components/inventory/EfficientMaterialSelector";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface TransferLineItem {
  itemId: string;
  itemCode: string;
  materialRegisterSerialNo?: string | null;
  itemName: string;
  unit: string;
  availableQty: number;
  quantity: number;
  remarks: string;
}

export default function CreateTransferModal({ isOpen, onClose, onSuccess }: Props) {
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [sourceLocation, setSourceLocation] = useState("");
  const [destinationLocation, setDestinationLocation] = useState("");
  const [remarks, setRemarks] = useState("");
  const [selectedItemCode, setSelectedItemCode] = useState("");
  const [lineItems, setLineItems] = useState<TransferLineItem[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [itemsRes, locsRes] = await Promise.all([
          fetch("/api/items?limit=5000"),
          fetch("/api/master/locations"),
        ]);

        const itemsJson = await itemsRes.json();
        const locsJson = await locsRes.json();

        if (itemsJson.success) {
          setCatalogItems(itemsJson.items || itemsJson.data || []);
        }

        if (locsJson.success && Array.isArray(locsJson.data)) {
          const names = locsJson.data.map((l: any) => l.name);
          setLocations(names);
          if (names.length >= 2) {
            setSourceLocation(names[0]);
            setDestinationLocation(names[1]);
          } else {
            setLocations(["Sikri Electrical Store Room", "Pagar Substation", "Main Store"]);
            setSourceLocation("Sikri Electrical Store Room");
            setDestinationLocation("Pagar Substation");
          }
        }
      } catch (err: any) {
        setError("Failed to load inventory or location masters");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [isOpen]);

  // Filter items by source location if selected
  const availableItemsForSource = catalogItems.filter(
    (item) => !sourceLocation || !item.location || item.location.toLowerCase() === sourceLocation.toLowerCase() || true
  );

  const handleAddItem = (itemCode: string) => {
    setSelectedItemCode(itemCode);
    const target = catalogItems.find((i) => i.itemCode === itemCode);
    if (!target) return;

    if (lineItems.some((l) => l.itemId === target.id)) {
      setError(`Material '${target.itemName}' is already added to this transfer.`);
      return;
    }

    setError(null);
    setLineItems((prev) => [
      ...prev,
      {
        itemId: target.id,
        itemCode: target.itemCode,
        materialRegisterSerialNo: target.materialRegisterSerialNo || null,
        itemName: target.itemName,
        unit: target.unit,
        availableQty: target.quantity,
        quantity: 1,
        remarks: "",
      },
    ]);
  };

  const handleUpdateQty = (index: number, val: number) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: val } : item))
    );
  };

  const handleRemoveItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourceLocation || !destinationLocation) {
      setError("Please select both source and destination locations.");
      return;
    }

    if (sourceLocation === destinationLocation) {
      setError("Source and destination locations must be different.");
      return;
    }

    if (lineItems.length === 0) {
      setError("Please add at least one material item to the transfer.");
      return;
    }

    for (const line of lineItems) {
      if (line.quantity <= 0 || isNaN(line.quantity)) {
        setError(`Transfer quantity for '${line.itemName}' must be positive.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLocation,
          destinationLocation,
          remarks,
          items: lineItems.map((l) => ({
            itemId: l.itemId,
            quantity: l.quantity,
            remarks: l.remarks,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to create transfer request");
      }

      setLineItems([]);
      setRemarks("");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to create transfer");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-lg text-purple-400">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Initiate Material Transfer</h2>
              <p className="text-xs text-slate-400">
                Transfer inventory between substations & store rooms with full stock conservation
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Source & Destination Locations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-800/40 border border-slate-700/60 rounded-xl">
            <div>
              <label className="block text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1.5">
                Source Location (Origin Store) <span className="text-red-400">*</span>
              </label>
              <select
                value={sourceLocation}
                onChange={(e) => setSourceLocation(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-medium"
                required
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1.5">
                Destination Location (Target Substation) <span className="text-red-400">*</span>
              </label>
              <select
                value={destinationLocation}
                onChange={(e) => setDestinationLocation(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-medium"
                required
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
              Transfer Reason / Movement Authorization Notes
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Inter-substation stock balancing for Sikri Electrical Store Room"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Material Selector */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <label className="block text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <Package className="w-4 h-4" />
              <span>Select Materials to Move</span>
            </label>

            <EfficientMaterialSelector
              items={availableItemsForSource}
              selectedItemCode={selectedItemCode}
              onSelect={handleAddItem}
              loading={loading}
              label="Select Material Item"
              required={false}
            />
          </div>

          {/* Line Items List */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Transfer Line Items ({lineItems.length})
            </span>

            {lineItems.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-800 rounded-lg bg-slate-900/50">
                <Package className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-medium">No items selected for transfer.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
                {lineItems.map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="p-3 bg-slate-800/60 border border-slate-700/80 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold bg-slate-900 text-purple-400 px-1.5 py-0.5 rounded">
                          {item.itemCode}
                        </span>
                        {item.materialRegisterSerialNo && (
                          <span className="font-mono text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800 px-1.5 py-0.5 rounded">
                            Reg: {item.materialRegisterSerialNo}
                          </span>
                        )}
                        <span className="font-semibold text-slate-200">{item.itemName}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        Source Stock: <strong className="text-emerald-400">{item.availableQty} {item.unit}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 block font-medium">Transfer Qty ({item.unit})</label>
                        <input
                          type="number"
                          min="0.1"
                          max={item.availableQty}
                          step="any"
                          value={item.quantity}
                          onChange={(e) => handleUpdateQty(idx, parseFloat(e.target.value) || 0)}
                          className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 font-bold focus:border-purple-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded transition-colors self-end"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || lineItems.length === 0}
            className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-purple-950/50"
          >
            {submitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Submitting Transfer...</span>
              </>
            ) : (
              <>
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Initiate Transfer Request</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
