import { prisma } from "@/lib/db/prisma";
import { normalizeMaterialText } from "@/lib/services/categoryIdentificationService";

export interface PreviousEntrySuggestion {
  category: string;
  category1: string;
  category2: string;
  category3?: string;
  category4?: string;
  category5?: string;
  categoryNodeId: string | null;
  unit: string;
  location: string;
  subLocation?: string;
  manufacturer?: string;
  countryOfOrigin?: string;
  description?: string;
  specificationSummary?: string;
  matchedRecord: {
    itemCode: string;
    itemName: string;
  };
  matchType: "EXACT" | "SIMILAR_VARIANT" | "BASE_SIMILARITY" | "TECHNICAL_SIMILARITY";
  confidence: number;
}

/**
 * Extract physical dimension, metric size, or electrical rating tokens.
 */
export function extractDimensions(text: string): string[] {
  if (!text) return [];
  const dims: string[] = [];
  const regexes = [
    // Metric fasteners: M4, M6, M4*12, M4x12, M8*25, M10 etc.
    /\bm\d+(\.\d+)?(\s*[\*x×]\s*\d+(\.\d+)?)?\b/gi,
    // Dimensions with units: 1.5 sqmm, 12 sqmm, 50 mm, 1 inch, etc.
    /\b\d+(\.\d+)?\s*(mm|sqmm|sq\s*mm|cm|inch|in|m)\b/gi,
    // Electrical ratings: 6A, 10 Amp, 20AMP, 415V, 11KV, 33KV, 4KVA, 400W, etc.
    /\b\d+(\.\d+)?\s*(a|amp|amps|v|volt|volts|kv|w|watt|watts|kw|hp|kva|mfd|uf|pf)\b/gi,
    // Multi-way / poles / cores / contacts
    /\b\d+\s*(way|pin|core|pole|p)\b/gi,
    /\b\d+no(\s*\+\s*\d+nc)?\b/gi,
    /\b\d+nc(\s*\+\s*\d+no)?\b/gi,
  ];

  for (const r of regexes) {
    const matches = text.match(r);
    if (matches) {
      for (const m of matches) {
        const trimmed = m.trim();
        if (!dims.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
          dims.push(trimmed);
        }
      }
    }
  }
  return dims;
}

/**
 * Remove physical dimensions, metric sizes, and electrical ratings to isolate the base material name.
 */
export function stripDimensions(text: string): string {
  if (!text) return "";
  let s = text.toLowerCase();

  // Strip metric fasteners: M4, M6, M4*12, etc.
  s = s.replace(/\bm\d+(\.\d+)?(\s*[\*x×]\s*\d+(\.\d+)?)?\b/gi, " ");
  // Strip dimensions: 1.5 sqmm, 12 sqmm, 50 mm, etc.
  s = s.replace(/\b\d+(\.\d+)?\s*(mm|sqmm|sq\s*mm|cm|inch|in|m)\b/gi, " ");
  // Strip ratings: 10a, 20amp, 415v, 4kva, 400w, etc.
  s = s.replace(/\b\d+(\.\d+)?\s*(a|amp|amps|v|volt|volts|kv|w|watt|watts|kw|hp|kva|mfd|uf|pf)\b/gi, " ");
  // Strip way, pin, core, pole, contacts
  s = s.replace(/\b\d+\s*(way|pin|core|pole|p)\b/gi, " ");
  s = s.replace(/\b\d+no(\s*\+\s*\d+nc)?\b/gi, " ");
  s = s.replace(/\b\d+nc(\s*\+\s*\d+no)?\b/gi, " ");
  // Strip standalone numbers
  s = s.replace(/\b\d+\b/g, " ");

  return s.replace(/\s+/g, " ").trim();
}

/**
 * Adapts specification template from a similar previous record to the new variant name.
 */
function adaptSpecificationTemplate(
  prevSpecSummary: string | null | undefined,
  inputName: string,
  prevName: string
): string | undefined {
  if (!prevSpecSummary || !prevSpecSummary.trim()) return undefined;
  const spec = prevSpecSummary.trim();

  // If exact match or previous template doesn't contain old dimensions, reuse safely
  const inputDims = extractDimensions(inputName);
  const prevDims = extractDimensions(prevName);

  if (inputDims.length === 0 || prevDims.length === 0) {
    // If no specific dimension differences detected, reuse if template is general
    if (!/\b(pcs|drum|packet|set)\b/i.test(spec)) {
      return spec;
    }
    return undefined;
  }

  // Check common pattern: "SIZE M4" -> "SIZE M6"
  const primaryInputDim = inputDims[0].toUpperCase();
  const primaryPrevDim = prevDims[0].toUpperCase();

  if (spec.toUpperCase().includes(primaryPrevDim)) {
    const regex = new RegExp(`\\b${primaryPrevDim.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return spec.replace(regex, primaryInputDim);
  }

  // Check pattern: "SIZE <dim>"
  if (/^size\s+/i.test(spec)) {
    return `SIZE ${primaryInputDim}`;
  }

  // If template has generic prefix: "Size / Specification: <prevDim>..."
  if (/^size\s*\/\s*specification\s*:/i.test(spec)) {
    return spec.replace(/Size\s*\/\s*Specification\s*:[^,]+/i, `Size / Specification: ${primaryInputDim}`);
  }

  return undefined;
}

/**
 * Adapts material description safely, omitting inventory quantities or variant-specific anomalies.
 */
function adaptDescription(
  prevDesc: string | null | undefined,
  isExactMatch: boolean
): string | undefined {
  if (!prevDesc || !prevDesc.trim()) return undefined;
  const desc = prevDesc.trim();

  if (isExactMatch) {
    return desc;
  }

  // Never copy stock quantities, counts, or physical condition remarks across variants
  if (/\b(\d+\s*pcs|drum|set old|damaged|box of \d+)\b/i.test(desc)) {
    return undefined;
  }

  // If it's a general material utility description, suggest it
  if (desc.length > 5 && !/\b\d+\s*(pcs|nos|meters|mtr|drum)\b/i.test(desc)) {
    return desc;
  }

  return undefined;
}

/**
 * Main service to find smart suggestions from verified previous inventory records.
 */
export async function findSmartPreviousEntry(
  inputName: string
): Promise<PreviousEntrySuggestion | null> {
  const trimmed = inputName ? inputName.trim() : "";
  if (!trimmed || trimmed.length < 2) {
    return null;
  }

  const normInput = normalizeMaterialText(trimmed);
  const baseInput = stripDimensions(normInput);

  // Fetch verified inventory master records
  const items = await prisma.inventoryItem.findMany({
    where: {
      category: { not: "" },
      unit: { not: "" },
    },
    select: {
      id: true,
      itemCode: true,
      itemName: true,
      category: true,
      category1: true,
      category2: true,
      category3: true,
      category4: true,
      category5: true,
      unit: true,
      location: true,
      subLocation: true,
      manufacturer: true,
      countryOfOrigin: true,
      description: true,
      specificationSummary: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!items || items.length === 0) {
    return null;
  }

  let bestMatch: (typeof items)[0] | null = null;
  let bestScore = 0;
  let bestMatchType: PreviousEntrySuggestion["matchType"] = "SIMILAR_VARIANT";

  for (const item of items) {
    const normItem = normalizeMaterialText(item.itemName);
    const baseItem = stripDimensions(normItem);

    // 0. Domain isolation guards: prevent cross-discipline false collisions (e.g., hex socket screw vs wall socket)
    const isFastenerInput = /\b(screw|bolt|nut|mut|stud|rivet|csk|countersunk|washer|fastener)\b/i.test(normInput);
    const isFastenerItem = item.category === "Fasteners & Hardware";
    if (isFastenerInput !== isFastenerItem && (isFastenerInput || isFastenerItem)) {
      continue;
    }

    const isBreakerAccInput = /\b(circuit\s+breaker|breaker|motoris(ed|e)\s+breaker|vcb|acb|mccb)\b/i.test(normInput);
    const isHouseWiringItem = item.category === "House Wiring Material";
    if (isBreakerAccInput && isHouseWiringItem) {
      continue;
    }

    let score = 0;
    let matchType: PreviousEntrySuggestion["matchType"] = "SIMILAR_VARIANT";

    // 1. EXACT FULL NAME MATCH
    if (normInput === normItem) {
      score = 1000;
      matchType = "EXACT";
    }
    // 2. SAME BASE MATERIAL NAME (e.g. Plain Washer M6 vs Plain Washer M4)
    else if (baseInput && baseItem && baseInput === baseItem && baseInput.length >= 3) {
      score = 800;
      matchType = "SIMILAR_VARIANT";
    }
    // 3. BASE MATERIAL SUBSTRING MATCH (e.g. "ht hex nut" contains "hex nut")
    else if (
      baseInput &&
      baseItem &&
      (baseInput.includes(baseItem) || baseItem.includes(baseInput)) &&
      Math.min(baseInput.length, baseItem.length) >= 4
    ) {
      const ratio = Math.min(baseInput.length, baseItem.length) / Math.max(baseInput.length, baseItem.length);
      if (ratio >= 0.60) {
        score = Math.round(ratio * 750);
        matchType = "BASE_SIMILARITY";
      }
    }
    // 4. TOKEN OVERLAP & TECHNICAL SIMILARITY
    else {
      const inTokens = new Set(normInput.split(" ").filter((t) => t.length > 2));
      const itemTokens = new Set(normItem.split(" ").filter((t) => t.length > 2));
      const intersection = [...inTokens].filter((t) => itemTokens.has(t));
      const union = new Set([...inTokens, ...itemTokens]);

      if (union.size > 0) {
        const jaccard = intersection.length / union.size;
        if (jaccard >= 0.60) {
          score = Math.round(jaccard * 500);
          matchType = "TECHNICAL_SIMILARITY";
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = item;
      bestMatchType = matchType;
    }
  }

  // Reliability threshold: if no reliable match, return null
  if (!bestMatch || bestScore < 400) {
    return null;
  }

  // Resolve CategoryNode ID for dynamic branch specifications
  let leafNodeId: string | null = null;
  try {
    const nodes = await prisma.categoryNode.findMany({
      where: { isActive: true },
      select: { id: true, name: true, level: true, parentId: true },
    });

    const root = nodes.find(
      (n) => n.level === 0 && n.name.toLowerCase() === bestMatch?.category.toLowerCase()
    );
    if (root) {
      leafNodeId = root.id;
      if (bestMatch.category1) {
        const c1 = nodes.find(
          (n) =>
            n.level === 1 &&
            n.parentId === root.id &&
            n.name.toLowerCase() === bestMatch?.category1?.toLowerCase()
        );
        if (c1) {
          leafNodeId = c1.id;
          if (bestMatch.category2) {
            const c2 = nodes.find(
              (n) =>
                n.level === 2 &&
                n.parentId === c1.id &&
                n.name.toLowerCase() === bestMatch?.category2?.toLowerCase()
            );
            if (c2) leafNodeId = c2.id;
          }
        }
      }
    }
  } catch (err) {
    console.error("Leaf node resolution error", err);
  }

  const isExact = bestMatchType === "EXACT";
  const suggestedDesc = adaptDescription(bestMatch.description, isExact);
  const suggestedSpec = isExact
    ? bestMatch.specificationSummary || undefined
    : adaptSpecificationTemplate(bestMatch.specificationSummary, trimmed, bestMatch.itemName);

  return {
    category: bestMatch.category,
    category1: bestMatch.category1 || "",
    category2: bestMatch.category2 || "",
    category3: bestMatch.category3 || undefined,
    category4: bestMatch.category4 || undefined,
    category5: bestMatch.category5 || undefined,
    categoryNodeId: leafNodeId,
    unit: bestMatch.unit,
    location: bestMatch.location,
    subLocation: bestMatch.subLocation || undefined,
    manufacturer: bestMatch.manufacturer || undefined,
    countryOfOrigin: bestMatch.countryOfOrigin || "India",
    description: suggestedDesc,
    specificationSummary: suggestedSpec,
    matchedRecord: {
      itemCode: bestMatch.itemCode,
      itemName: bestMatch.itemName,
    },
    matchType: bestMatchType,
    confidence: bestScore,
  };
}
