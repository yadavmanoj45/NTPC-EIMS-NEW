"use client";

import React, { useState, useEffect } from "react";
import { X, Undo2, Search, AlertTriangle, Loader2 } from "lucide-react";

interface CreateReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ItemOption {
  id: string;
  itemCode: string;
  itemName: string;
  unit: string;
  location: string;
  quantity: number;
}

export default function CreateReturnModal({ isOpen, onClose, onSuccess }: CreateReturnModalProps) {
  const [locations, setLocations] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [items, setItems] = useState<ItemOption[]>([]);
  const [selectedItem, setSelectedItem] = useState<ItemOption | null>(null);
  const [quantity, setQuantity] = useState<string>("");
  const [department, setDepartment] = useState<string>("");
  const [condition, setCondition] = useState<"GOOD" | "DAMAGED" | "DEFECTIVE" | "NEEDS_REPAIR">("GOOD");
  const [remarks, setRemarks] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingItems, setLoadingItems] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch locations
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

  // Fetch items when location changes
  useEffect(() => {
    if (!isOpen || !selectedLocation) return;
    async function fetchItems() {
      setLoadingItems(true);
      try {
        const res = await fetch(`/api/items?limit=5000&location=${encodeURIComponent(selectedLocation)}`);
        const json = await res.json();
        const itemsList = json.items || json.data || [];
        if (json.success && Array.isArray(itemsList)) {
          setItems(itemsList);
          setSelectedItem(null);
        }
      } catch (err) {
        console.error("Failed to fetch location items", err);
      } finally {
        setLoadingItems(false);
      }
    }
    fetchItems();
  }, [isOpen, selectedLocation]);

  if (!isOpen) return null;

  const filteredItems = items.filter(
    (item) =>
      item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.itemCode.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedItem) {
      setError("Please select a material item to return.");
      return;
    }

    const parsedQty = parseFloat(quantity);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setError("Return quantity must be a positive number.");
      return;
    }

    if (!department.trim()) {
      setError("Department / Division is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: selectedItem.id,
          quantity: parsedQty,
          department: department.trim(),
          condition,
          remarks: remarks.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to submit material return.");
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
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-400">
              <Undo2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Log Material Return</h2>
              <p className="text-xs text-slate-400">Return unused, damaged, or surplus materials to inventory store</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-slate-300">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Location & Department */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Substation / Storage Location
              </label>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Returning Department / Division
              </label>
              <input
                type="text"
                placeholder="e.g. Electrical Maintenance, O&M"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Material Selection */}
          <div>
            <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
              Select Material Item
            </label>

            <div className="relative mb-2">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Filter items by code or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="border border-slate-800 rounded-lg max-h-40 overflow-y-auto bg-slate-950/60 custom-scrollbar">
              {loadingItems ? (
                <div className="py-6 text-center text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> Loading items...
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="py-6 text-center text-slate-500">No materials found for location "{selectedLocation}".</div>
              ) : (
                <div className="divide-y divide-slate-800/60">
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={`p-2.5 cursor-pointer flex items-center justify-between transition-colors ${
                          isSelected ? "bg-cyan-500/20 text-white font-semibold border-l-4 border-cyan-400" : "hover:bg-slate-800/40"
                        }`}
                      >
                        <div>
                          <span className="font-mono text-cyan-400 mr-2">{item.itemCode}</span>
                          <span>{item.itemName}</span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          Current: {item.quantity} {item.unit}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Selected Item Summary & Quantity */}
          {selectedItem && (
            <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-lg flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase text-slate-400 block font-semibold">Selected Material</span>
                <span className="font-bold text-slate-100">{selectedItem.itemName} ({selectedItem.itemCode})</span>
              </div>
              <span className="text-xs font-mono text-cyan-300">Unit: {selectedItem.unit}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Returned Quantity ({selectedItem ? selectedItem.unit : "Units"})
              </label>
              <input
                type="number"
                step="any"
                min="0.0001"
                placeholder="Enter quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Material Physical Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="GOOD">GOOD (Unused / Normal Stock)</option>
                <option value="DAMAGED">DAMAGED (Physical damage)</option>
                <option value="DEFECTIVE">DEFECTIVE (Faulty / Non-functional)</option>
                <option value="NEEDS_REPAIR">NEEDS_REPAIR (Requires Overhaul)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-1">
              Remarks / Return Reason
            </label>
            <input
              type="text"
              placeholder="e.g. Excess material after Bay 2 maintenance completion"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <p className="text-[11px] text-slate-500">
              Returned items require manager inspection before restocking.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedItem}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg shadow-lg shadow-purple-600/20 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}
                Submit Return Log
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
