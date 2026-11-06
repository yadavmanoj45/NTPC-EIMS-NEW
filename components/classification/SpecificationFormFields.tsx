"use client";

import React, { useEffect, useState } from "react";
import { SpecificationDefinitionWithOptions } from "@/lib/services/masterService";
import { Sliders } from "lucide-react";

interface Props {
  leafNodeId: string | null;
  values: Record<string, string>; // specDefinitionId -> value
  onChange: (updatedValues: Record<string, string>) => void;
  disabled?: boolean;
}

export default function SpecificationFormFields({ leafNodeId, values, onChange, disabled }: Props) {
  const [specs, setSpecs] = useState<SpecificationDefinitionWithOptions[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!leafNodeId) {
      setSpecs([]);
      return;
    }

    async function loadSpecs() {
      try {
        setLoading(true);
        const res = await fetch(`/api/master/specifications?nodeId=${leafNodeId}`);
        const data = await res.json();
        if (data.success) {
          setSpecs(data.data);
        } else {
          setSpecs([]);
        }
      } catch (err) {
        console.error("Failed to load node specifications", err);
        setSpecs([]);
      } finally {
        setLoading(false);
      }
    }

    loadSpecs();
  }, [leafNodeId]);

  if (!leafNodeId) {
    return (
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500 text-center italic">
        Select a complete classification branch to view dynamic specifications.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500 flex items-center gap-2">
        <div className="w-3.5 h-3.5 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
        <span>Loading dynamic branch specifications...</span>
      </div>
    );
  }

  if (specs.length === 0) {
    return (
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500 text-center">
        No specific dynamic specifications attached to this classification leaf node.
      </div>
    );
  }

  const handleSpecValueChange = (specDefId: string, val: string) => {
    onChange({
      ...values,
      [specDefId]: val,
    });
  };

  return (
    <div className="space-y-4 bg-slate-50 p-4 border border-slate-200 rounded-md">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 pb-2 border-b border-slate-200">
        <Sliders className="w-4 h-4 text-cyan-600" />
        Dynamic Specifications ({specs.length})
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {specs.map((spec) => {
          const currentValue = values[spec.id] || "";
          return (
            <div key={spec.id}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {spec.label} {spec.required && <span className="text-red-500">*</span>}
              </label>

              {spec.dataType === "SELECT" ? (
                <div>
                  <select
                    value={currentValue}
                    onChange={(e) => handleSpecValueChange(spec.id, e.target.value)}
                    disabled={disabled || spec.options.length === 0}
                    required={spec.required}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">-- Select {spec.label} --</option>
                    {spec.options.map((opt) => (
                      <option key={opt.id} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                  {spec.options.length === 0 && (
                    <p className="text-[11px] text-amber-600 mt-1 italic">
                      No values configured in master data (Admin can configure)
                    </p>
                  )}
                </div>
              ) : (
                <input
                  type={spec.dataType === "NUMBER" ? "number" : "text"}
                  value={currentValue}
                  onChange={(e) => handleSpecValueChange(spec.id, e.target.value)}
                  disabled={disabled}
                  required={spec.required}
                  placeholder={
                    spec.dataType === "TEXT"
                      ? spec.label.toLowerCase().includes("size") ||
                        spec.label.toLowerCase().includes("specification")
                        ? `Enter size/spec, e.g. 50 × 6 mm, 80 mm × 2 m, 25 kg Bag`
                        : `Enter ${spec.label}`
                      : `Enter ${spec.label}`
                  }
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 disabled:bg-slate-100"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
