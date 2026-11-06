"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import CascadingClassificationSelector, {
  ClassificationSelections,
} from "@/components/classification/CascadingClassificationSelector";
import SpecificationFormFields from "@/components/classification/SpecificationFormFields";
import type { SpecificationDefinitionWithOptions } from "@/lib/services/masterService";
import { Edit, ArrowLeft, CheckCircle2, AlertCircle, Save, Info } from "lucide-react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";

export default function EditInventoryPage() {
  const router = useRouter();
  const params = useParams();
  const itemCode = (params?.itemCode as string) || "";

  const [session, setSession] = useState<any>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const [units, setUnits] = useState<string[]>([]);
  const [loadingItem, setLoadingItem] = useState(true);

  // Form State
  const [materialRegisterSerialNo, setMaterialRegisterSerialNo] = useState("");
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("Numbers");
  const [location, setLocation] = useState("");
  const [locationOther, setLocationOther] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [minimumStock, setMinimumStock] = useState("5");
  const [maximumStock, setMaximumStock] = useState("100");
  const [barcode, setBarcode] = useState("");

  const [classification, setClassification] = useState<ClassificationSelections>({
    category: "",
    category1: "",
    category2: "",
    category3: "",
    category4: "",
    category5: "",
    categoryOther: "",
    category1Other: "",
    category2Other: "",
    category3Other: "",
    category4Other: "",
    category5Other: "",
  });
  const [leafNodeId, setLeafNodeId] = useState<string | null>(null);
  const [specValues, setSpecValues] = useState<Record<string, string>>({});
  // Track loaded spec definitions for client-side required validation
  const [specDefs, setSpecDefs] = useState<SpecificationDefinitionWithOptions[]>([]);

  // Fetch spec definitions when leaf node changes
  useEffect(() => {
    if (!leafNodeId) {
      setSpecDefs([]);
      return;
    }
    fetch(`/api/master/specifications?nodeId=${leafNodeId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setSpecDefs(d.data);
        else setSpecDefs([]);
      })
      .catch(() => setSpecDefs([]));
  }, [leafNodeId]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const sessionRes = await fetch("/api/auth/me");
        const sessionData = await sessionRes.json();
        if (sessionData.success) {
          setSession(sessionData.user);
        }

        try {
          const unitsRes = await fetch("/api/master/units");
          const unitsData = await unitsRes.json();
          if (unitsData.success && Array.isArray(unitsData.data) && unitsData.data.length > 0) {
            setUnits(unitsData.data.map((u: any) => u.name));
          } else {
            setUnits(["Numbers", "Meters", "Kilograms", "Sets", "Rolls", "Liters", "PAC"]);
          }
        } catch {
          setUnits(["Numbers", "Meters", "Kilograms", "Sets", "Rolls", "Liters", "PAC"]);
        }
        setLocations(["Pagar Substation", "Sikri Electrical Store Room", "Other"]);

        // Fetch existing item
        const itemRes = await fetch(`/api/items/${itemCode}`);
        const itemData = await itemRes.json();
        if (itemData.success) {
          const item = itemData.data;
          setMaterialRegisterSerialNo(item.materialRegisterSerialNo || "");
          setItemName(item.itemName);
          setDescription(item.description || "");
          setUnit(item.unit);

          const locVal = item.location || "";
          if (locVal === "Pagar Substation" || locVal === "Sikri Electrical Store Room") {
            setLocation(locVal);
            setLocationOther("");
          } else if (locVal) {
            setLocation("Other");
            setLocationOther(locVal);
          } else {
            setLocation("");
            setLocationOther("");
          }

          setQuantity(item.quantity.toString());
          setMinimumStock(item.minimumStock.toString());
          setMaximumStock(item.maximumStock.toString());
          setBarcode(item.barcode || "");

          setClassification({
            category: item.category || "",
            category1: item.category1 || "",
            category2: item.category2 || "",
            category3: item.category3 || "",
            category4: item.category4 || "",
            category5: item.category5 || "",
            categoryOther: item.categoryOther || "",
            category1Other: item.category1Other || "",
            category2Other: item.category2Other || "",
            category3Other: item.category3Other || "",
            category4Other: item.category4Other || "",
            category5Other: item.category5Other || "",
          });

          // Map specifications
          if (item.specifications) {
            const specMap: Record<string, string> = {};
            item.specifications.forEach((s: any) => {
              specMap[s.specificationDefinitionId] = s.value;
            });
            setSpecValues(specMap);
          }
        } else {
          setError(itemData.error || "Item not found");
        }
      } catch (err) {
        console.error("Failed to load item", err);
        setError("Failed to load item details");
      } finally {
        setLoadingItem(false);
      }
    }
    init();
  }, [itemCode]);

  const handleClassificationChange = (updated: ClassificationSelections, newLeafId: string | null) => {
    setClassification(updated);
    setLeafNodeId(newLeafId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!materialRegisterSerialNo.trim()) {
      setError("Material Register Serial Number is required.");
      return;
    }

    if (!itemName.trim()) {
      setError("Item Name is required.");
      return;
    }

    const finalLocation = location === "Other" ? locationOther.trim() : location.trim();

    if (!location) {
      setError("Please select a Storage Location.");
      return;
    }

    if (location === "Other" && !locationOther.trim()) {
      setError("Please enter the location.");
      return;
    }

    if (!finalLocation) {
      setError("Please enter the location.");
      return;
    }

    // Validate required dynamic specifications
    const missingRequiredSpecs = specDefs.filter(
      (spec) => spec.required && (!specValues[spec.id] || !specValues[spec.id].trim())
    );
    if (missingRequiredSpecs.length > 0) {
      setError(
        `Required specification field(s) missing: ${missingRequiredSpecs.map((s) => s.label).join(", ")}. Please fill in the Dynamic Branch Specifications section.`
      );
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        materialRegisterSerialNo: materialRegisterSerialNo.trim(),
        itemName: itemName.trim(),
        description: description.trim() || undefined,
        unit,
        location: finalLocation,
        quantity: parseFloat(quantity) || 0,
        minimumStock: parseFloat(minimumStock) || 0,
        maximumStock: parseFloat(maximumStock) || 0,
        barcode: barcode.trim() || undefined,
        categoryNodeId: leafNodeId || undefined,
        category: classification.category,
        category1: classification.category1 || undefined,
        category2: classification.category2 || undefined,
        category3: classification.category3 || undefined,
        category4: classification.category4 || undefined,
        category5: classification.category5 || undefined,
        categoryOther: classification.categoryOther || undefined,
        category1Other: classification.category1Other || undefined,
        category2Other: classification.category2Other || undefined,
        category3Other: classification.category3Other || undefined,
        category4Other: classification.category4Other || undefined,
        category5Other: classification.category5Other || undefined,
        specifications: specValues,
      };

      const res = await fetch(`/api/items/${itemCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setSuccess(`Item [${itemCode}] updated successfully!`);
        setTimeout(() => {
          router.push(`/inventory/${itemCode}`);
        }, 1200);
      } else {
        setError(data.error || "Failed to update inventory item");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingItem) {
    return (
      <AppShell userSession={session}>
        <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Loading item details for edit...</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell userSession={session}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Edit className="w-6 h-6 text-cyan-600" />
              Edit Inventory Item: [{itemCode}]
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Modify master details, classification hierarchy, and specification values.
            </p>
          </div>
          <Link
            href={`/inventory/${itemCode}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors shadow-2xs self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Item Details
          </Link>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              Basic Information
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Material Register Serial Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={materialRegisterSerialNo}
                  onChange={(e) => setMaterialRegisterSerialNo(e.target.value)}
                  placeholder="Enter serial number from Material Register"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm font-mono text-slate-900 focus:ring-2 focus:ring-cyan-500 shadow-2xs"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Manual entry from physical Material Register. Exact value preserved (e.g. 001, 025, 125/A, MR-026, 001/2026). Multiple materials under the same serial number are fully allowed.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Item Code (Immutable)
                </label>
                <input
                  type="text"
                  disabled
                  value={itemCode}
                  className="w-full bg-slate-100 border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-600 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Unit of Measurement <span className="text-red-500">*</span>
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  {units.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Storage Location <span className="text-red-500">*</span>
                </label>
                <select
                  value={location}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocation(val);
                    if (val !== "Other") {
                      setLocationOther("");
                    }
                  }}
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 font-medium"
                >
                  <option value="">Select Storage Location</option>
                  <option value="Pagar Substation">Pagar Substation</option>
                  <option value="Sikri Electrical Store Room">Sikri Electrical Store Room</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {location === "Other" && (
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                    Other Location <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={locationOther}
                    onChange={(e) => setLocationOther(e.target.value)}
                    placeholder="Enter location manually"
                    className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 font-medium"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Classification */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              Classification Engine
            </h2>

            <CascadingClassificationSelector
              value={classification}
              onChange={handleClassificationChange}
            />
          </div>

          {/* Specifications */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              Branch Specifications
            </h2>

            <SpecificationFormFields
              leafNodeId={leafNodeId}
              values={specValues}
              onChange={setSpecValues}
            />
          </div>

          {/* Stock Thresholds */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              Quantities & Limits
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Current Quantity
                </label>
                <input
                  type="number"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Minimum Stock Threshold
                </label>
                <input
                  type="number"
                  step="any"
                  value={minimumStock}
                  onChange={(e) => setMinimumStock(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Maximum Capacity Limit
                </label>
                <input
                  type="number"
                  step="any"
                  value={maximumStock}
                  onChange={(e) => setMaximumStock(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <Link
              href={`/inventory/${itemCode}`}
              className="px-4 py-2.5 border border-slate-300 rounded-md text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-md text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Update Item</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
