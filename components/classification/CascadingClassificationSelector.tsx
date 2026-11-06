"use client";

import React, { useEffect, useState, useMemo } from "react";
import { ChevronRight, Layers, AlertCircle } from "lucide-react";
import { sortAlphabetically } from "@/lib/utils/sortUtils";
import SearchableSelect from "@/components/ui/SearchableSelect";

export interface CategoryNodeItem {
  id: string;
  name: string;
  parentId: string | null;
  level: number;
  specifications?: any[];
}

export interface ClassificationSelections {
  category: string;
  category1: string;
  category2: string;
  category3: string;
  category4: string;
  category5: string;
  category6?: string;
  categoryOther?: string;
  category1Other?: string;
  category2Other?: string;
  category3Other?: string;
  category4Other?: string;
  category5Other?: string;
  [key: string]: string | undefined;
}

interface Props {
  value: ClassificationSelections;
  onChange: (updated: ClassificationSelections, leafNodeId: string | null) => void;
  disabled?: boolean;
}

export const initialClassificationSelections: ClassificationSelections = {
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
};

export default function CascadingClassificationSelector({ value, onChange, disabled }: Props) {
  const [treeNodes, setTreeNodes] = useState<CategoryNodeItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchTree() {
      try {
        setLoading(true);
        const res = await fetch("/api/master/tree?full=true");
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setTreeNodes(data.data);
        } else {
          setError(data.error || "Failed to load master tree");
        }
      } catch (err: any) {
        setError(err.message || "Failed to fetch classification master data");
      } finally {
        setLoading(false);
      }
    }
    fetchTree();
  }, []);

  const getLevelKey = (level: number) => {
    return level === 0 ? "category" : `category${level}`;
  };

  const getLevelOtherKey = (level: number) => {
    return level === 0 ? "categoryOther" : `category${level}Other`;
  };

  const getLevelLabel = (level: number) => {
    return level === 0 ? "Category" : `Category ${level}`;
  };

  const isOtherOrManualOption = (val: string) => {
    if (!val) return false;
    const lower = val.toLowerCase().trim();

    // 1. Exact "other", "others"
    if (lower === "other" || lower === "others") {
      return true;
    }

    // 2. Exact "sizes", "size"
    if (lower === "sizes" || lower === "size") {
      return true;
    }

    // 3. Exact "accessories name", "accessory name"
    if (lower === "accessories name" || lower === "accessory name") {
      return true;
    }

    // 4. Exact "wattage", "wattages", "wattage details"
    if (lower === "wattage" || lower === "wattages" || lower === "wattage details") {
      return true;
    }

    return false;
  };

  // Compute dynamic N-level options and active leaf node
  const { levelsData, activeLeafNodeId, pathParts } = useMemo(() => {
    if (!treeNodes || treeNodes.length === 0) {
      return { levelsData: [], activeLeafNodeId: null, pathParts: [] };
    }

    const levels: {
      level: number;
      key: string;
      otherKey: string;
      label: string;
      selectedValue: string;
      otherValue: string;
      options: string[];
      isSingleManualOption: boolean;
    }[] = [];

    let currentParentId: string | null = null;
    let currentLevel = 0;
    let lastSelectedNodeId: string | null = null;
    const parts: string[] = [];

    while (true) {
      const levelKey = getLevelKey(currentLevel);
      const levelOtherKey = getLevelOtherKey(currentLevel);
      let selectedVal = (value[levelKey] as string) || "";
      const otherVal = (value[levelOtherKey] as string) || "";

      // Fetch nodes at currentLevel under currentParentId
      const currentNodes = treeNodes.filter(
        (n) => n.level === currentLevel && (currentLevel === 0 ? n.parentId === null : n.parentId === currentParentId)
      );

      const uniqueNames = Array.from(new Set(currentNodes.map((n) => n.name)));
      const sortedNames = sortAlphabetically(uniqueNames);

      // If no nodes exist at this level and user hasn't selected anything, stop loop
      if (sortedNames.length === 0 && !selectedVal && currentLevel > 0) {
        break;
      }

      // Ensure selectedVal aligns with exact option casing
      const matchedOption = sortedNames.find(
        (opt) => opt === selectedVal || opt.toLowerCase().trim() === selectedVal.toLowerCase().trim()
      );
      if (matchedOption) {
        selectedVal = matchedOption;
      }

      // Detect if this level has a single manual option (e.g. "Accessories Name", "Sizes")
      const isSingleManualOption = sortedNames.length === 1 && isOtherOrManualOption(sortedNames[0]);
      if (isSingleManualOption && !selectedVal) {
        selectedVal = sortedNames[0];
      }

      levels.push({
        level: currentLevel,
        key: levelKey,
        otherKey: levelOtherKey,
        label: getLevelLabel(currentLevel),
        selectedValue: selectedVal,
        otherValue: otherVal,
        options: sortedNames,
        isSingleManualOption,
      });

      if (selectedVal) {
        if (isSingleManualOption) {
          if (otherVal) {
            parts.push(otherVal);
          }
        } else {
          parts.push(otherVal ? `${selectedVal} (${otherVal})` : selectedVal);
        }

        const matchingNode = currentNodes.find(
          (n) => n.name === selectedVal || n.name.toLowerCase().trim() === selectedVal.toLowerCase().trim()
        );
        if (matchingNode) {
          currentParentId = matchingNode.id;
          lastSelectedNodeId = matchingNode.id;
        } else {
          break;
        }
      } else {
        break;
      }

      // Check if child nodes exist for currentParentId
      const childCount = treeNodes.filter(
        (n) => n.level === currentLevel + 1 && n.parentId === currentParentId
      ).length;

      if (childCount === 0) {
        break;
      }

      currentLevel++;
    }

    return { levelsData: levels, activeLeafNodeId: lastSelectedNodeId, pathParts: parts };
  }, [treeNodes, value]);

  // Sync auto-selected single manual options back to parent component
  useEffect(() => {
    let needsUpdate = false;
    const updated = { ...value };
    for (const lvl of levelsData) {
      if (lvl.isSingleManualOption && updated[lvl.key] !== lvl.selectedValue) {
        updated[lvl.key] = lvl.selectedValue;
        needsUpdate = true;
      }
    }
    if (needsUpdate) {
      onChange(updated, activeLeafNodeId);
    }
  }, [levelsData, value, activeLeafNodeId, onChange]);

  // Handle Parent Change with automatic cascading resets for all descendants
  const handleLevelChange = (changedLevel: number, newVal: string) => {
    const updated: ClassificationSelections = { ...value };
    const changedKey = getLevelKey(changedLevel);
    const changedOtherKey = getLevelOtherKey(changedLevel);

    updated[changedKey] = newVal;
    updated[changedOtherKey] = "";

    // Reset all descendant levels
    let resetLevel = changedLevel + 1;
    while (true) {
      const resetKey = getLevelKey(resetLevel);
      const resetOtherKey = getLevelOtherKey(resetLevel);
      let found = false;

      if (resetKey in updated || value[resetKey] !== undefined) {
        updated[resetKey] = "";
        found = true;
      }
      if (resetOtherKey in updated || value[resetOtherKey] !== undefined) {
        updated[resetOtherKey] = "";
        found = true;
      }

      if (!found && resetLevel > 10) break;
      resetLevel++;
    }

    // Determine leaf node ID
    let newLeafId: string | null = null;
    let parentId: string | null = null;

    for (let l = 0; l <= changedLevel; l++) {
      const lKey = getLevelKey(l);
      const lVal = updated[lKey];
      if (!lVal) break;

      const nodes = treeNodes.filter(
        (n) => n.level === l && (l === 0 ? n.parentId === null : n.parentId === parentId)
      );
      const match = nodes.find((n) => n.name === lVal);
      if (match) {
        newLeafId = match.id;
        parentId = match.id;
      }
    }

    // Auto-select next level if it has a single manual option (e.g. "Accessories Name" or "Sizes")
    if (parentId) {
      const nextLevelNodes = treeNodes.filter(
        (n) => n.level === changedLevel + 1 && n.parentId === parentId
      );
      const uniqueNextNames = Array.from(new Set(nextLevelNodes.map((n) => n.name)));
      if (uniqueNextNames.length === 1 && isOtherOrManualOption(uniqueNextNames[0])) {
        const nextKey = getLevelKey(changedLevel + 1);
        updated[nextKey] = uniqueNextNames[0];

        const matchNext = nextLevelNodes.find((n) => n.name === uniqueNextNames[0]);
        if (matchNext) {
          newLeafId = matchNext.id;
        }
      }
    }

    onChange(updated, newLeafId);
  };

  if (loading) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-slate-500 text-sm flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
        <span>Loading classification master tree...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm flex items-center gap-2">
        <AlertCircle className="w-4 h-4" />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Classification Path Breadcrumb Preview */}
      {pathParts.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs flex items-center flex-wrap gap-1 text-slate-700">
          <span className="font-semibold text-slate-500 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-cyan-600" /> Path:
          </span>
          {pathParts.map((part, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-400" />}
              <span className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                {part}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Dynamic N-Level Dropdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {levelsData.map((lvl) => {
          const placeholder = `-- Select ${lvl.label} --`;
          const dropdownOptions = [
            { label: placeholder, value: "" },
            ...lvl.options.map((opt) => ({ label: opt, value: opt })),
          ];

          const selTrimmed = (lvl.selectedValue || (lvl.options.length === 1 ? lvl.options[0] : "")).toLowerCase().trim();
          const isAccessoryNameSelect = selTrimmed === "accessories name" || selTrimmed === "accessory name";
          const isSizeSelect = selTrimmed === "sizes" || selTrimmed === "size";
          const isWattageSelect = selTrimmed === "wattage" || selTrimmed === "wattages" || selTrimmed === "wattage details";

          // If this level's only option is a manual option (e.g. "Accessories Name" or "Sizes" or "Wattage"):
          // Render the text input field DIRECTLY in place of the redundant dropdown!
          if (lvl.isSingleManualOption) {
            return (
              <div key={lvl.key}>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  {isAccessoryNameSelect
                    ? "Manually Type Accessory Name"
                    : isSizeSelect
                    ? "Specify Size Details"
                    : isWattageSelect
                    ? "Specify Wattage Details"
                    : `${lvl.label} Details`} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={lvl.otherValue}
                  onChange={(e) => {
                    const updated = { ...value, [lvl.otherKey]: e.target.value };
                    if (!updated[lvl.key] && lvl.options.length === 1) {
                      updated[lvl.key] = lvl.options[0];
                    }
                    onChange(updated, activeLeafNodeId);
                  }}
                  placeholder={
                    isAccessoryNameSelect
                      ? "Manually type accessory name (e.g. Spacer Damper, Corona Ring, Strain Clamp)"
                      : isSizeSelect
                      ? "Manually type size (e.g. 1.5 sq mm, 70 sq mm, 120 sq mm, 3/4 inch)"
                      : isWattageSelect
                      ? "Manually type wattage (e.g. 9W, 12W, 50W, 100W, 500W)"
                      : `Specify ${lvl.label}`
                  }
                  disabled={disabled}
                  className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 font-medium"
                />
              </div>
            );
          }

          // Otherwise render normal SearchableSelect dropdown (+ optional Other input if chosen from multi-option list)
          return (
            <div key={lvl.key}>
              <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                {lvl.label} {lvl.level === 0 && <span className="text-red-500">*</span>}
              </label>
              <SearchableSelect
                options={dropdownOptions}
                value={lvl.selectedValue}
                onChange={(val) => handleLevelChange(lvl.level, val)}
                disabled={disabled}
                placeholder={placeholder}
                clearable={!!lvl.selectedValue}
              />
              {isOtherOrManualOption(lvl.selectedValue) && (
                <div className="mt-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isAccessoryNameSelect
                      ? "Manually Type Accessory Name *"
                      : isSizeSelect
                      ? "Specify Size Details *"
                      : isWattageSelect
                      ? "Specify Wattage Details *"
                      : `${lvl.label} Other *`}
                  </label>
                  <input
                    type="text"
                    value={lvl.otherValue}
                    onChange={(e) => {
                      const updated = { ...value, [lvl.otherKey]: e.target.value };
                      onChange(updated, activeLeafNodeId);
                    }}
                    placeholder={
                      isAccessoryNameSelect
                        ? "Manually type accessory name (e.g. Spacer Damper, Corona Ring, Strain Clamp)"
                        : isSizeSelect
                        ? "Manually type size (e.g. 1.5 sq mm, 70 sq mm, 120 sq mm, 3/4 inch)"
                        : isWattageSelect
                        ? "Manually type wattage (e.g. 9W, 12W, 50W, 100W, 500W)"
                        : `Specify ${lvl.label}`
                    }
                    disabled={disabled}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-cyan-500 font-medium"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
