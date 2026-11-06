"use client";

import React, { useEffect, useState, useMemo } from "react";
import { sortAlphabetically } from "@/lib/utils/sortUtils";
import SearchableSelect from "@/components/ui/SearchableSelect";

export interface CategoryFilterValues {
  category?: string;
  category1?: string;
  category2?: string;
  category3?: string;
  category4?: string;
  category5?: string;
  category6?: string;
  [key: string]: string | undefined;
}

export const initialCategoryFilterValues: CategoryFilterValues = {
  category: "",
  category1: "",
  category2: "",
  category3: "",
  category4: "",
};

interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
  level: number;
}

interface Props {
  value: CategoryFilterValues;
  onChange: (updated: CategoryFilterValues) => void;
  disabled?: boolean;
  compact?: boolean;
}

export default function CascadingCategoryFilter({ value, onChange, disabled, compact = false }: Props) {
  const [treeNodes, setTreeNodes] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTree() {
      try {
        setLoading(true);
        const res = await fetch("/api/master/tree?full=true");
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setTreeNodes(data.data);
        }
      } catch (e) {
        console.error("Failed to load category tree for filter", e);
      } finally {
        setLoading(false);
      }
    }
    fetchTree();
  }, []);

  // Map level key names dynamically: 0 -> 'category', 1 -> 'category1', 2 -> 'category2', etc.
  const getLevelKey = (level: number) => {
    return level === 0 ? "category" : `category${level}`;
  };

  const getLevelLabel = (level: number) => {
    return level === 0 ? "Category" : `Category ${level}`;
  };

  // Compute dynamic N-level dropdown options loop without any fixed maximum limit
  const computedLevels = useMemo(() => {
    if (!treeNodes || treeNodes.length === 0) return [];

    const levelsData: {
      level: number;
      key: string;
      label: string;
      selectedValue: string;
      options: string[];
    }[] = [];

    let activeParentIds: Set<string> | null = null;
    let currentLevel = 0;
    let keepProcessing = true;

    while (keepProcessing) {
      const levelKey = getLevelKey(currentLevel);
      const selectedVal = (value[levelKey] as string) || "";

      // Fetch nodes at current level matching activeParentIds
      let currentNodes: CategoryNode[] = [];
      if (currentLevel === 0) {
        currentNodes = treeNodes.filter((n) => n.level === 0);
      } else if (activeParentIds) {
        currentNodes = treeNodes.filter(
          (n) => n.level === currentLevel && n.parentId && activeParentIds!.has(n.parentId)
        );
      }

      // Extract unique display names
      const uniqueNames = Array.from(new Set(currentNodes.map((n) => n.name)));
      const sortedNames = sortAlphabetically(uniqueNames);

      // If no options exist and user has selected nothing at this level, stop loop
      if (sortedNames.length === 0 && !selectedVal && currentLevel > 0) {
        keepProcessing = false;
        break;
      }

      levelsData.push({
        level: currentLevel,
        key: levelKey,
        label: getLevelLabel(currentLevel),
        selectedValue: selectedVal,
        options: sortedNames,
      });

      // Update activeParentIds for next level
      if (selectedVal) {
        const matching = currentNodes.filter((n) => n.name === selectedVal);
        activeParentIds = new Set(matching.map((n) => n.id));
      } else {
        // If "All" selected at this level, active parents are all nodes at this level
        activeParentIds = new Set(currentNodes.map((n) => n.id));
      }

      // Check if there are any child nodes existing for activeParentIds
      const childCount = treeNodes.filter(
        (n) => n.level === currentLevel + 1 && n.parentId && activeParentIds!.has(n.parentId)
      ).length;

      if (childCount === 0 && !selectedVal) {
        keepProcessing = false;
      } else {
        currentLevel++;
      }
    }

    return levelsData;
  }, [treeNodes, value]);

  // Handle level value change with automatic cascading resets for all descendant levels
  const handleLevelChange = (changedLevel: number, newVal: string) => {
    const updated: CategoryFilterValues = { ...value };
    const changedKey = getLevelKey(changedLevel);
    updated[changedKey] = newVal;

    // Reset all descendant levels
    let resetLevel = changedLevel + 1;
    while (true) {
      const resetKey = getLevelKey(resetLevel);
      if (resetKey in updated || value[resetKey] !== undefined) {
        updated[resetKey] = "";
        resetLevel++;
      } else {
        break;
      }
    }

    onChange(updated);
  };

  const labelClass = "block text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300 mb-1";

  if (loading) {
    return (
      <div className="text-xs text-slate-400 py-1 flex items-center gap-2">
        <div className="w-3 h-3 border-2 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
        <span>Loading category filters...</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 w-full">
      {computedLevels.map((lvl) => {
        const allOptionLabel = `All ${lvl.label === "Category" ? "Categories" : lvl.label}`;
        const dropdownOptions = [
          { label: allOptionLabel, value: "" },
          ...lvl.options.map((opt) => ({ label: opt, value: opt })),
        ];

        return (
          <div key={lvl.key}>
            <label className={labelClass}>{lvl.label}</label>
            <SearchableSelect
              options={dropdownOptions}
              value={lvl.selectedValue}
              onChange={(val) => handleLevelChange(lvl.level, val)}
              disabled={disabled || lvl.options.length === 0}
              placeholder={allOptionLabel}
              compact={compact}
              clearable={!!lvl.selectedValue}
            />
          </div>
        );
      })}
    </div>
  );
}
