"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, Send, AlertCircle, Package } from "lucide-react";
import EfficientMaterialSelector from "@/components/inventory/EfficientMaterialSelector";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userDepartment?: string;
}

interface RequestLineItem {
  itemId: string;
  itemCode: string;
  materialRegisterSerialNo?: string | null;
  itemName: string;
  unit: string;
  availableQty: number;
  requestedQty: number;
  remarks: string;
}

export default function CreateRequestModal({
  isOpen,
  onClose,
  onSuccess,
  userDepartment = "Substation Operations",
}: Props) {
  const [catalogItems, setCatalogItems] = useState<any[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [selectedItemCode, setSelectedItemCode] = useState("");
  const [targetLocation, setTargetLocation] = useState("");
  const [purpose, setPurpose] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [lineItems, setLineItems] = useState<RequestLineItem[]>([]);

  // Fetch Inventory Catalog & Master Locations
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
          const locNames = locsJson.data.map((l: any) => l.name);
          setLocations(locNames);
          if (locNames.length > 0 && !targetLocation) {
            setTargetLocation(locNames[0]);
          }
        } else {
          setLocations(["Pagar Substation", "Sikri Electrical Store Room", "Main Electrical Store"]);
          setTargetLocation("Pagar Substation");
        }
      } catch (err: any) {
        setError("Failed to load inventory catalog or location masters");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [isOpen]);

  // Add Item to Line Items List
  const handleAddItem = (itemCode: string) => {
    if (!itemCode) return;
    const target = catalogItems.find((i) => i.itemCode === itemCode);
    if (!target) return;

    // Check if item already exists in line items
    if (lineItems.some((l) => l.itemId === target.id)) {
      setError(`Material '${target.itemName}' is already added to this request.`);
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
        requestedQty: 1,
        remarks: "",
      },
    ]);
    setSelectedItemCode("");
  };

  const handleUpdateQty = (index: number, val: number) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, requestedQty: val } : item))
    );
  };

  const handleUpdateRemarks = (index: number, val: string) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, remarks: val } : item))
    );
  };

  const handleRemoveItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!targetLocation.trim()) {
      setError("Please select or specify a target location.");
      return;
    }

    if (lineItems.length === 0) {
      setError("Please add at least one material item to the requisition.");
      return;
    }

    for (const line of lineItems) {
      if (line.requestedQty <= 0 || isNaN(line.requestedQty)) {
        setError(`Requested quantity for '${line.itemName}' must be a positive number.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: targetLocation,
          purpose,
          priority,
          items: lineItems.map((l) => ({
            itemId: l.itemId,
            requestedQty: l.requestedQty,
            remarks: l.remarks,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to submit material request");
      }

      // Reset form
      setLineItems([]);
      setPurpose("");
      setSelectedItemCode("");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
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
            <div className="p-2 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-cyan-400">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Create Material Requisition</h2>
              <p className="text-xs text-slate-400">
                Submit an official PSU material demand request for electrical store issue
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

          {/* Location & Priority Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Target Substation / Location <span className="text-red-400">*</span>
              </label>
              <select
                value={targetLocation}
                onChange={(e) => setTargetLocation(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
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
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="LOW">LOW — Routine Maintenance</option>
                <option value="MEDIUM">MEDIUM — Standard Requisition</option>
                <option value="HIGH">HIGH — Urgent Shutdown Work</option>
                <option value="URGENT">URGENT — Emergency Bay Restoration</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Department
              </label>
              <input
                type="text"
                value={userDepartment}
                readOnly
                className="w-full bg-slate-800/50 border border-slate-700/60 rounded-lg px-3 py-2 text-xs text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Purpose / Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
              Work Order / Requisition Purpose
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. 33kV Transformer Bay 2 Overhaul & Cable Jointing"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Material Selection Section */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <label className="block text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <Package className="w-4 h-4" />
              <span>Select Materials from Catalog</span>
            </label>

            <EfficientMaterialSelector
              items={catalogItems}
              selectedItemCode={selectedItemCode}
              onSelect={handleAddItem}
              loading={loading}
              label="Search & Add Material"
              required={false}
            />
          </div>

          {/* Selected Line Items List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Requested Materials List ({lineItems.length})
              </span>
            </div>

            {lineItems.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-800 rounded-lg bg-slate-900/50">
                <Package className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-medium">No materials added yet.</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Use the material selector above to add items to your requisition.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                {lineItems.map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="p-3 bg-slate-800/60 border border-slate-700/80 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold bg-slate-900 text-cyan-400 px-1.5 py-0.5 rounded">
                          {item.itemCode}
                        </span>
                        {item.materialRegisterSerialNo && (
                          <span className="font-mono text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800 px-1.5 py-0.5 rounded">
                            Reg: {item.materialRegisterSerialNo}
                          </span>
                        )}
                        <span className="font-semibold text-slate-200">{item.itemName}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 mt-0.5 block">
                        Store Stock Available:{" "}
                        <strong className="text-emerald-400">
                          {item.availableQty} {item.unit}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 block font-medium">Qty ({item.unit})</label>
                        <input
                          type="number"
                          min="0.1"
                          step="any"
                          value={item.requestedQty}
                          onChange={(e) => handleUpdateQty(idx, parseFloat(e.target.value) || 0)}
                          className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 font-bold focus:border-cyan-500"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block font-medium">Remarks</label>
                        <input
                          type="text"
                          value={item.remarks}
                          onChange={(e) => handleUpdateRemarks(idx, e.target.value)}
                          placeholder="Optional notes..."
                          className="w-32 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 focus:border-cyan-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded transition-colors self-end"
                        title="Remove item"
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

        {/* Footer Actions */}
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
            className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-cyan-950/50"
          >
            {submitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Submitting Requisition...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Submit Material Requisition</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
