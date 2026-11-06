"use client";

import React, { useState, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import CascadingClassificationSelector, {
  ClassificationSelections,
  initialClassificationSelections,
} from "@/components/classification/CascadingClassificationSelector";
import SpecificationFormFields from "@/components/classification/SpecificationFormFields";
import type { SpecificationDefinitionWithOptions } from "@/lib/services/masterService";
import { PackagePlus, ArrowLeft, CheckCircle2, AlertCircle, Save, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AddInventoryPage() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [locations, setLocations] = useState<string[]>([]);
  interface UnitOption {
    name: string;
    symbol: string;
    label: string;
  }
  const [units, setUnits] = useState<UnitOption[]>([]);

  // 1. Basic Information
  const [itemCode, setItemCode] = useState("");
  const [materialRegisterSerialNo, setMaterialRegisterSerialNo] = useState("");
  const [itemName, setItemName] = useState("");

  // 2. Dynamic Classification
  const [classification, setClassification] = useState<ClassificationSelections>(initialClassificationSelections);
  const [leafNodeId, setLeafNodeId] = useState<string | null>(null);

  // 3. Dynamic Branch Specifications
  const [specValues, setSpecValues] = useState<Record<string, string>>({});
  // Track loaded spec definitions for client-side required validation
  const [specDefs, setSpecDefs] = useState<SpecificationDefinitionWithOptions[]>([]);

  // Fetch spec definitions when leaf node changes (mirroring SpecificationFormFields)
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

  // 4. Location
  const [location, setLocation] = useState("");
  const [locationOther, setLocationOther] = useState("");
  const [subLocation, setSubLocation] = useState("");

  // 5. Manufacture Details
  const [manufacturer, setManufacturer] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [countryOfOrigin, setCountryOfOrigin] = useState("India");

  // 6. Supplier Details
  const [supplierName, setSupplierName] = useState("");
  const [supplierContact, setSupplierContact] = useState("");
  const [poReference, setPoReference] = useState("");

  // 7. Stock Management
  const [quantity, setQuantity] = useState("0"); // Initial Quantity
  const [unit, setUnit] = useState("Numbers");
  const [minimumStock, setMinimumStock] = useState("5");
  const [maximumStock, setMaximumStock] = useState("100");

  // 8. Commercial Details & Status
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [status, setStatus] = useState("IN_STOCK");

  // 9. Descriptions & Specifications
  const [description, setDescription] = useState("");
  const [specificationSummary, setSpecificationSummary] = useState("");

  // 10. Identification & Barcode
  const [barcode, setBarcode] = useState("");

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
            setUnits(
              unitsData.data.map((u: any) => ({
                name: u.name,
                symbol: u.symbol || "",
                label: u.label || (u.symbol ? `${u.symbol} – ${u.name}` : u.name),
              }))
            );
          } else {
            setUnits([
              { name: "Numbers", symbol: "NOS", label: "NOS – Numbers" },
              { name: "Meters", symbol: "MTR", label: "MTR – Meters" },
              { name: "Kilograms", symbol: "KG", label: "KG – Kilograms" },
              { name: "Sets", symbol: "SET", label: "SET – Sets" },
              { name: "Rolls", symbol: "ROLL", label: "ROLL – Rolls" },
              { name: "Liters", symbol: "LTR", label: "LTR – Liters" },
              { name: "PAC", symbol: "PAC", label: "PAC – PAC" },
            ]);
          }
        } catch {
          setUnits([
            { name: "Numbers", symbol: "NOS", label: "NOS – Numbers" },
            { name: "Meters", symbol: "MTR", label: "MTR – Meters" },
            { name: "Kilograms", symbol: "KG", label: "KG – Kilograms" },
            { name: "Sets", symbol: "SET", label: "SET – Sets" },
            { name: "Rolls", symbol: "ROLL", label: "ROLL – Rolls" },
            { name: "Liters", symbol: "LTR", label: "LTR – Liters" },
            { name: "PAC", symbol: "PAC", label: "PAC – PAC" },
          ]);
        }
        setLocations(["Pagar Substation", "Sikri Electrical Store Room", "Other"]);
      } catch (err) {
        console.error("Init failed", err);
      }
    }
    init();
  }, []);

  // Track auto-identified category vs intentional manual override
  const [autoIdentifiedCategory, setAutoIdentifiedCategory] = useState<string | null>(null);
  const userManuallySelectedCategoryRef = React.useRef<boolean>(false);
  // Track fields touched manually by the user to guarantee user-entered values are NEVER silently overwritten
  const userTouchedFieldsRef = React.useRef<Record<string, boolean>>({});
  // Track auto-suggested values
  const autoSuggestedValuesRef = React.useRef<Record<string, any>>({});

  const handleClassificationChange = (updated: ClassificationSelections, newLeafId: string | null) => {
    // If user changes category manually to something different from what was auto-identified, respect manual choice
    if (autoIdentifiedCategory && updated.category && updated.category !== autoIdentifiedCategory) {
      userManuallySelectedCategoryRef.current = true;
    } else if (!updated.category) {
      userManuallySelectedCategoryRef.current = false;
    }
    if (newLeafId !== leafNodeId) {
      setSpecValues({});
    }
    setClassification(updated);
    setLeafNodeId(newLeafId);
    if (updated.category && error === "Please select a Category.") {
      setError(null);
    }
  };

  // Ref to track latest request ID to cancel / ignore stale API responses
  const activeRequestIdRef = React.useRef<number>(0);

  // Smart Previous Entry Suggestions & Automatic Material Category Identification
  useEffect(() => {
    const trimmed = itemName.trim();
    if (!trimmed || trimmed.length < 2) {
      if (!userManuallySelectedCategoryRef.current && autoIdentifiedCategory) {
        setClassification(initialClassificationSelections);
        setLeafNodeId(null);
      }
      setAutoIdentifiedCategory(null);
      return;
    }

    const currentReqId = ++activeRequestIdRef.current;

    // Live Debounce (300ms) for high-performance fluid user typing
    const timer = setTimeout(async () => {
      try {
        const canApplyCategory =
          !userManuallySelectedCategoryRef.current ||
          !classification.category ||
          classification.category === autoIdentifiedCategory;

        // 1. Search previously saved and verified inventory master records for similar materials
        const suggestRes = await fetch(`/api/items/suggest-previous?name=${encodeURIComponent(trimmed)}`);
        const suggestData = await suggestRes.json();

        // Check if request is still current
        if (activeRequestIdRef.current !== currentReqId) return;

        if (suggestData.success && suggestData.suggestion) {
          const s = suggestData.suggestion;

          // Category suggestion
          if (canApplyCategory && s.category) {
            setAutoIdentifiedCategory(s.category);
            userManuallySelectedCategoryRef.current = false;
            setClassification((prev) => ({
              ...prev,
              category: s.category,
              category1: s.category1 || "",
              category2: s.category2 || "",
              category3: s.category3 || "",
              category4: s.category4 || "",
              category5: s.category5 || "",
            }));
            if (s.categoryNodeId) {
              setLeafNodeId(s.categoryNodeId);
            }
            if (error === "Please select a Category.") {
              setError(null);
            }
          }

          // Unit suggestion
          if (!userTouchedFieldsRef.current.unit && s.unit) {
            setUnit(s.unit);
            autoSuggestedValuesRef.current.unit = s.unit;
          }

          // Storage Location suggestion
          if (!userTouchedFieldsRef.current.location && s.location) {
            if (s.location === "Pagar Substation" || s.location === "Sikri Electrical Store Room") {
              setLocation(s.location);
              setLocationOther("");
            } else {
              setLocation("Other");
              setLocationOther(s.location);
            }
            autoSuggestedValuesRef.current.location = s.location;
          }

          // Sub-location suggestion
          if (!userTouchedFieldsRef.current.subLocation && s.subLocation) {
            setSubLocation(s.subLocation);
            autoSuggestedValuesRef.current.subLocation = s.subLocation;
          }

          // Manufacturer / Brand suggestion
          if (!userTouchedFieldsRef.current.manufacturer && s.manufacturer) {
            setManufacturer(s.manufacturer);
            autoSuggestedValuesRef.current.manufacturer = s.manufacturer;
          }

          // Country of Origin suggestion
          if (!userTouchedFieldsRef.current.countryOfOrigin && s.countryOfOrigin) {
            setCountryOfOrigin(s.countryOfOrigin);
            autoSuggestedValuesRef.current.countryOfOrigin = s.countryOfOrigin;
          }

          // Relevant Material Description suggestion
          if (!userTouchedFieldsRef.current.description && s.description) {
            setDescription(s.description);
            autoSuggestedValuesRef.current.description = s.description;
          }

          // Relevant Specification Template suggestion
          if (!userTouchedFieldsRef.current.specificationSummary && s.specificationSummary) {
            setSpecificationSummary(s.specificationSummary);
            autoSuggestedValuesRef.current.specificationSummary = s.specificationSummary;
          }

          return;
        }

        // 2. If no previous inventory item match exists, identify category via category master
        const catRes = await fetch(`/api/categories/identify?name=${encodeURIComponent(trimmed)}`);
        const catData = await catRes.json();

        // Check if request is still current
        if (activeRequestIdRef.current !== currentReqId) return;

        if (catData.success && catData.identified) {
          const { category, category1, category2, category3, category4, category5, categoryNodeId } = catData.identified;

          // Only auto-select if user hasn't made an intentional manual selection
          if (canApplyCategory && category) {
            setAutoIdentifiedCategory(category);
            userManuallySelectedCategoryRef.current = false;
            setClassification((prev) => ({
              ...prev,
              category,
              category1: category1 || "",
              category2: category2 || "",
              category3: category3 || "",
              category4: category4 || "",
              category5: category5 || "",
            }));
            if (categoryNodeId) {
              setLeafNodeId(categoryNodeId);
            }
            if (error === "Please select a Category.") {
              setError(null);
            }
          }

          // Suggest unit from material description if user has not manually set a unit
          if (catData.identified.suggestedUnit && !userTouchedFieldsRef.current.unit) {
            setUnit(catData.identified.suggestedUnit);
            autoSuggestedValuesRef.current.unit = catData.identified.suggestedUnit;
          }
        }
      } catch (err) {
        console.error("Auto suggestion error", err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [itemName, error]);

  const [nameDuplicateError, setNameDuplicateError] = useState<{
    isDuplicate: boolean;
    existingItem?: any;
    message?: string;
  } | null>(null);
  const [checkingName, setCheckingName] = useState(false);

  const checkDuplicateName = async (name: string, cat?: string) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length < 2) {
      setNameDuplicateError(null);
      return;
    }
    setCheckingName(true);
    try {
      const activeCategory = cat || classification.category || "";
      const res = await fetch(
        `/api/items/check-name?name=${encodeURIComponent(trimmed)}&category=${encodeURIComponent(activeCategory)}`
      );
      const data = await res.json();
      if (data.isDuplicate) {
        setNameDuplicateError({
          isDuplicate: true,
          existingItem: data.existingItem,
          message: data.message,
        });
      } else {
        setNameDuplicateError(null);
      }
    } catch (e) {
      console.error("Name duplicate check error", e);
    } finally {
      setCheckingName(false);
    }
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

    if (nameDuplicateError?.isDuplicate) {
      setError(
        `Material '${itemName}' already exists in inventory (Code: ${nameDuplicateError.existingItem?.itemCode}). To receive or add stock, please use Stock IN instead of creating a duplicate inventory record.`
      );
      return;
    }

    if (!classification.category) {
      setError("Please select a Category.");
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
        itemCode: itemCode.trim() || undefined,
        materialRegisterSerialNo: materialRegisterSerialNo.trim(),
        itemName: itemName.trim(),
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
        location: finalLocation,
        subLocation: subLocation.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
        modelNumber: modelNumber.trim() || undefined,
        partNumber: partNumber.trim() || undefined,
        countryOfOrigin: countryOfOrigin.trim() || undefined,
        supplierName: supplierName.trim() || undefined,
        supplierContact: supplierContact.trim() || undefined,
        poReference: poReference.trim() || undefined,
        quantity: parseFloat(quantity) || 0,
        unit,
        minimumStock: parseFloat(minimumStock) || 0,
        maximumStock: parseFloat(maximumStock) || 0,
        purchasePrice: purchasePrice ? parseFloat(purchasePrice) : undefined,
        sellingPrice: sellingPrice ? parseFloat(sellingPrice) : undefined,
        purchaseDate: purchaseDate || undefined,
        status,
        description: description.trim() || undefined,
        specificationSummary: specificationSummary.trim() || undefined,
        barcode: barcode.trim() || undefined,
      };

      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setSuccess(`Item [${data.data.itemCode}] ${data.data.itemName} created successfully!`);
        setTimeout(() => {
          router.push(`/inventory/${data.data.itemCode}`);
        }, 1200);
      } else {
        setError(data.error || "Failed to create inventory item");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell userSession={session}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <PackagePlus className="w-6 h-6 text-cyan-600" />
              Add Inventory Item
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Create a new electrical material master record across all 10 standard enterprise sections.
            </p>
          </div>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors shadow-2xs self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Inventory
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
          {/* Section 1: Basic Information */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              1. Basic Information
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
                  Manual entry from physical Material Register. Exact format preserved (e.g., 001, 025, 125/A, MR-026, 001/2026). Multiple materials under the same serial number are fully allowed.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Item Code <span className="text-slate-400 font-normal">(Auto-generated if blank)</span>
                </label>
                <input
                  type="text"
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  placeholder="e.g. NML-ELE-00104"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => {
                      setItemName(e.target.value);
                      if (nameDuplicateError) setNameDuplicateError(null);
                    }}
                    onBlur={(e) => checkDuplicateName(e.target.value)}
                    placeholder="e.g. 33 KV XLPE Armoured Power Cable 3 Core"
                    className={`w-full bg-white border rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 ${
                      nameDuplicateError?.isDuplicate ? "border-amber-400 bg-amber-50/20" : "border-slate-300"
                    }`}
                  />
                  {checkingName && (
                    <div className="absolute right-3 top-2.5 flex items-center gap-1.5 text-xs text-slate-400">
                      <div className="w-3 h-3 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                      <span>Checking catalog...</span>
                    </div>
                  )}
                </div>

                {nameDuplicateError?.isDuplicate && (
                  <div className="mt-2.5 p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <strong className="font-semibold block">Material Already Exists in Catalog:</strong>
                        <p className="mt-0.5">{nameDuplicateError.message}</p>
                      </div>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <Link
                        href={`/stock-in?itemCode=${nameDuplicateError.existingItem?.itemCode}`}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-amber-600 text-white rounded text-xs font-semibold hover:bg-amber-700 transition shadow-2xs"
                      >
                        Go to Stock IN for &quot;{nameDuplicateError.existingItem?.itemName}&quot; &rarr;
                      </Link>
                      <Link
                        href={`/stock-out?itemCode=${nameDuplicateError.existingItem?.itemCode}`}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-white text-amber-800 border border-amber-300 rounded text-xs font-semibold hover:bg-amber-100 transition shadow-2xs"
                      >
                        Go to Stock OUT &rarr;
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Dynamic Electrical Classification */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              2. Dynamic Electrical Classification
            </h2>

            <CascadingClassificationSelector
              value={classification}
              onChange={handleClassificationChange}
            />
          </div>

          {/* Section 3: Dynamic Branch Specifications */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              3. Dynamic Branch Specifications
            </h2>

            <SpecificationFormFields
              leafNodeId={leafNodeId}
              values={specValues}
              onChange={setSpecValues}
            />
          </div>

          {/* Section 4: Location */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              4. Location
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Storage Location <span className="text-red-500">*</span>
                </label>
                <select
                  value={location}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.location = true;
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
                    onChange={(e) => {
                      userTouchedFieldsRef.current.location = true;
                      setLocationOther(e.target.value);
                    }}
                    placeholder="Enter location manually"
                    className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 font-medium"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Sub-Location / Rack / Bin Details
                </label>
                <input
                  type="text"
                  value={subLocation}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.subLocation = true;
                    setSubLocation(e.target.value);
                  }}
                  placeholder="e.g. Rack B-3 / Shelf 2"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Manufacture Details */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              5. Manufacture Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Manufacturer / Brand Name
                </label>
                <input
                  type="text"
                  value={manufacturer}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.manufacturer = true;
                    setManufacturer(e.target.value);
                  }}
                  placeholder="e.g. Havells / Polycab / L&T"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Model Number
                </label>
                <input
                  type="text"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  placeholder="e.g. XLPE-33KV-3C"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Part / Serial Number
                </label>
                <input
                  type="text"
                  value={partNumber}
                  onChange={(e) => setPartNumber(e.target.value)}
                  placeholder="e.g. Part #8849-A"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Country of Origin
                </label>
                <input
                  type="text"
                  value={countryOfOrigin}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.countryOfOrigin = true;
                    setCountryOfOrigin(e.target.value);
                  }}
                  placeholder="e.g. India"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Section 6: Supplier Details */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              6. Supplier Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Supplier / Vendor Name
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. National Electrical Suppliers"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Supplier Contact / Phone
                </label>
                <input
                  type="text"
                  value={supplierContact}
                  onChange={(e) => setSupplierContact(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Invoice / PO Reference Number
                </label>
                <input
                  type="text"
                  value={poReference}
                  onChange={(e) => setPoReference(e.target.value)}
                  placeholder="e.g. PO-2026-8891"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Section 7: Stock Management */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              7. Stock Management
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Initial Quantity <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="0"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Unit <span className="text-red-500">*</span>
                </label>
                <select
                  value={unit}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.unit = true;
                    setUnit(e.target.value);
                  }}
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  {units.map((u) => (
                    <option key={u.name} value={u.name}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Minimum Stock Threshold <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={minimumStock}
                  onChange={(e) => setMinimumStock(e.target.value)}
                  placeholder="5"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Maximum Stock Threshold
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={maximumStock}
                  onChange={(e) => setMaximumStock(e.target.value)}
                  placeholder="100"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Section 8: Commercial Details & Status */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              8. Commercial Details & Status
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Purchase Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Selling Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Purchase Date
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="IN_STOCK">IN STOCK</option>
                  <option value="LOW_STOCK">LOW STOCK</option>
                  <option value="OUT_OF_STOCK">OUT OF STOCK</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 9: Descriptions & Specifications */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              9. Descriptions & Specifications
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.description = true;
                    setDescription(e.target.value);
                  }}
                  placeholder="Electrical power cable suitable for industrial power distribution applications."
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">Optional. Detailed general description of the item.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Specification Summary
                </label>
                <textarea
                  rows={2}
                  value={specificationSummary}
                  onChange={(e) => {
                    userTouchedFieldsRef.current.specificationSummary = true;
                    setSpecificationSummary(e.target.value);
                  }}
                  placeholder="e.g. 3 Core, 50 sq.mm, XLPE, Armoured, 1.1 kV"
                  className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">Optional. Concise technical/electrical specifications summary.</p>
              </div>
            </div>
          </div>

          {/* Section 10: Identification & Barcode */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2.5">
              10. Identification & Barcode
            </h2>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                Custom Barcode / Serial Number <span className="text-slate-400 font-normal">(Defaults to Item Code)</span>
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="e.g. 890104928192"
                className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => router.push("/inventory")}
              className="px-4 py-2.5 border border-slate-300 rounded-md text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-md text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving Item...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Inventory Item</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
