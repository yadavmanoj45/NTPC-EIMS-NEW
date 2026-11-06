"use client";

import React, { useState, useEffect } from "react";
import { X, Search, CheckSquare, AlertTriangle, ShieldCheck, Loader2 } from "lucide-react";

interface CreateVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface InventoryItemOption {
  id: string;
  itemCode: string;
  itemName: string;
  unit: string;
  location: string;
  quantity: number;
}

export default function CreateVerificationModal({ isOpen, onClose, onSuccess }: CreateVerificationModalProps) {
  const [locations, setLocations] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [items, setItems] = useState<InventoryItemOption[]>([]);
  const [counts, setCounts] = useState<Record<string, { physicalQty: string; remarks: string }>>({});
  const [loadingItems, setLoadingItems] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch location masters
  useEffect(() => {
    if (!isOpen) return;
    async function fetchLocations() {
      try {
        const res = await fetch("/api/master/locations");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const activeLocs = json.data.filter((l: any) => l.isActive !== false).map((l: any) => l.name);
          setLocations(activeLocs);
          if (activeLocs.length > 0 && !selectedLocation) {
            setSelectedLocation(activeLocs[0]);
          }
        }
      } catch (err) {
        console.error("Failed to load locations", err);
      }
    }
    fetchLocations();
  }, [isOpen]);

  // Fetch items when selected location changes
  useEffect(() => {
    if (!isOpen || !selectedLocation) return;
    async function fetchLocationItems() {
      setLoadingItems(true);
      setError(null);
      try {
        const res = await fetch(`/api/items?limit=5000&location=${encodeURIComponent(selectedLocation)}`);
        const json = await res.json();
        const itemsList = json.items || json.data || [];
        if (json.success && Array.isArray(itemsList)) {
          setItems(itemsList);
          // Initialize counts
          const initialCounts: Record<string, { physicalQty: string; remarks: string }> = {};
          itemsList.forEach((item: InventoryItemOption) => {
            initialCounts[item.id] = {
              physicalQty: String(item.quantity), // Default snapshot equal to system
              remarks: "",
            };
          });
          setCounts(initialCounts);
        } else {
          setItems([]);
        }
      } catch (err) {
        setError("Failed to fetch location inventory.");
      } finally {
        setLoadingItems(false);
      }
    }
    fetchLocationItems();
  }, [isOpen, selectedLocation]);

  if (!isOpen) return null;

  const handleQtyChange = (itemId: string, value: string) => {
    setCounts((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        physicalQty: value,
      },
    }));
  };

  const handleRemarksChange = (itemId: string, value: string) => {
    setCounts((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        remarks: value,
      },
    }));
  };

  const filteredItems = items.filter(
    (item) =>
      item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.itemCode.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmit = async (submitImmediate: boolean) => {
    setError(null);
    setIsSubmitting(true);

    try {
      const itemPayload = items.map((item) => {
        const entry = counts[item.id] || { physicalQty: String(item.quantity), remarks: "" };
        const parsedQty = parseFloat(entry.physicalQty);
        if (isNaN(parsedQty) || parsedQty < 0) {
          throw new Error(`Invalid physical count '${entry.physicalQty}' for material ${item.itemName}.`);
        }
        return {
          itemId: item.id,
          physicalQty: parsedQty,
          remarks: entry.remarks.trim() || undefined,
        };
      });

      if (itemPayload.length === 0) {
        throw new Error("No inventory items found for this location.");
      }

      const res = await fetch("/api/stock-verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: selectedLocation,
          items: itemPayload,
          isSubmitted: submitImmediate,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to create physical verification session.");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-4xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-cyan-400">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Start Physical Stock Verification</h2>
              <p className="text-xs text-slate-400">Record observed physical counts to calculate stock variances</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Controls */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Substation / Storage Location
              </label>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Filter Materials
              </label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search item code or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Table of Items */}
          <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950/50">
            {loadingItems ? (
              <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                Loading location inventory...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No material items found for location "{selectedLocation}".
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Item Code</th>
                      <th className="py-2.5 px-3">Material Name</th>
                      <th className="py-2.5 px-3 text-right">System Qty</th>
                      <th className="py-2.5 px-3 w-36">Physical Count</th>
                      <th className="py-2.5 px-3 text-center">Variance</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs text-slate-300">
                    {filteredItems.map((item) => {
                      const entry = counts[item.id] || { physicalQty: String(item.quantity), remarks: "" };
                      const physicalNum = parseFloat(entry.physicalQty) || 0;
                      const variance = Number((physicalNum - item.quantity).toFixed(4));

                      return (
                        <tr key={item.id} className="hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-mono text-cyan-400">{item.itemCode}</td>
                          <td className="py-2 px-3 font-medium text-slate-200">{item.itemName}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-300">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={entry.physicalQty}
                                onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                              />
                              <span className="text-[10px] text-slate-500">{item.unit}</span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-bold">
                            {variance === 0 ? (
                              <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-slate-800 text-slate-400">
                                0
                              </span>
                            ) : variance < 0 ? (
                              <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-red-500/20 text-red-400 border border-red-500/30">
                                {variance}
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                +{variance}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              placeholder="Reason / notes..."
                              value={entry.remarks}
                              onChange={(e) => handleRemarksChange(item.id, e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Physical count entry does not directly modify inventory balances until approved & executed.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => handleSubmit(false)}
              disabled={isSubmitting || filteredItems.length === 0}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={isSubmitting || filteredItems.length === 0}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-cyan-600/20 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Submit Verification
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
