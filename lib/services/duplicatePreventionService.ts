import { prisma } from "@/lib/db/prisma";

export interface MatchCandidate {
  id: string;
  itemCode: string;
  itemName: string;
  materialRegisterSerialNo?: string | null;
  category: string;
  unit: string;
  quantity: number;
  location: string;
  specificationSummary?: string | null;
  manufacturer?: string | null;
  modelNumber?: string | null;
  partNumber?: string | null;
  confidence: number;
  matchType: "EXACT_CODE" | "EXACT_NAME" | "MODEL_MATCH" | "FUZZY" | "AMBIGUOUS" | "NEW_ITEM";
  matchReason: string;
  specMismatchWarning?: string | null;
}

export interface MatchResult {
  bestMatch: MatchCandidate | null;
  matchStatus: "EXACT_CODE" | "EXACT_NAME" | "FUZZY" | "AMBIGUOUS" | "NEW_ITEM" | "UNMATCHED";
  confidence: number;
  candidates: MatchCandidate[];
  requiresConfirmation: boolean;
  warnings: string[];
}

/**
 * Standardize text for electrical inventory matching:
 * lowercase, trim whitespace, normalize dashes, standard electrical abbreviations.
 */
export function normalizeInventoryText(text: string | null | undefined): string {
  if (!text) return "";
  let norm = text.toLowerCase().trim();

  // Replace common symbols and multiple spaces
  norm = norm.replace(/[_\-\/\\]+/g, " ");
  norm = norm.replace(/\s+/g, " ");

  // 1. Correct common spelling variants & typos first
  norm = norm
    .replace(/\bjuction\b/g, "junction")
    .replace(/\btransfomer\b/g, "transformer")
    .replace(/\bcontacter\b/g, "contactor")
    .replace(/\bcabel\b/g, "cable");

  // 2. Normalize common electrical abbreviations
  norm = norm
    .replace(/\bsq\.?\s*mm\b/g, "sqmm")
    .replace(/\bdouble\s+door\s+distribution\s+board\b/g, "dddb")
    .replace(/\bdistribution\s+board\b/g, "db")
    .replace(/\bjunction\s+box\b/g, "jb")
    .replace(/\bnos?\.?\b/g, "numbers")
    .replace(/\bmtrs?\.?\b/g, "meters")
    .replace(/\bsets?\.?\b/g, "sets");

  return norm.trim();
}

/**
 * Levenshtein Distance for typo matching (e.g. Juction Box vs Junction Box)
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const d: number[][] = [];
  for (let i = 0; i <= m; i++) d[i] = [i];
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1, // deletion
        d[i][j - 1] + 1, // insertion
        d[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return d[m][n];
}

/**
 * String similarity ratio between 0.0 and 1.0 based on Levenshtein and Token overlap
 */
export function calculateTextSimilarity(s1: string, s2: string): number {
  const norm1 = normalizeInventoryText(s1);
  const norm2 = normalizeInventoryText(s2);

  if (norm1 === norm2) return 1.0;
  if (!norm1 || !norm2) return 0.0;

  // Normalized similarity
  const maxLen = Math.max(norm1.length, norm2.length);
  const levDist = levenshteinDistance(norm1, norm2);
  const levSim = 1 - levDist / maxLen;

  // Token Jaccard overlap
  const tokens1 = new Set(norm1.split(" ").filter((t) => t.length > 1));
  const tokens2 = new Set(norm2.split(" ").filter((t) => t.length > 1));

  let intersectionCount = 0;
  for (const t of Array.from(tokens1)) {
    if (tokens2.has(t)) intersectionCount++;
  }
  const unionCount = new Set([...Array.from(tokens1), ...Array.from(tokens2)]).size;
  const jaccardSim = unionCount > 0 ? intersectionCount / unionCount : 0;

  const combinedNormSim = levSim * 0.4 + jaccardSim * 0.6;

  // Direct clean text similarity (prior to acronym collapse)
  const clean1 = s1.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const clean2 = s2.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const directMaxLen = Math.max(clean1.length, clean2.length);
  const directLevSim = directMaxLen > 0 ? 1 - levenshteinDistance(clean1, clean2) / directMaxLen : 0;

  return Math.min(1.0, Math.max(0.0, Math.max(combinedNormSim, directLevSim)));
}

/**
 * Check if technical specifications have potential conflicts (e.g. 16 sqmm vs 25 sqmm, 220V vs 415V).
 */
export function checkSpecificationConflict(
  importedText: string,
  importedSpecs: string | undefined,
  existingItem: { itemName: string; specificationSummary?: string | null }
): string | null {
  const combinedImported = `${importedText} ${importedSpecs || ""}`.toLowerCase();
  const combinedExisting = `${existingItem.itemName} ${existingItem.specificationSummary || ""}`.toLowerCase();

  // 1. Check wire/lug sizes (e.g., "16 sqmm", "25 sqmm", "35 sqmm", "50 sqmm", "70 sqmm", "95 sqmm", "120 sqmm", "150 sqmm", "185 sqmm", "240 sqmm", "300 sqmm")
  const sizeRegex = /\b(\d+(?:\.\d+)?)\s*(?:sq\.?\s*mm|sqmm|sq)\b/g;
  const importedSizes = Array.from(combinedImported.matchAll(sizeRegex)).map((m) => m[1]);
  const existingSizes = Array.from(combinedExisting.matchAll(sizeRegex)).map((m) => m[1]);

  if (importedSizes.length > 0 && existingSizes.length > 0) {
    const hasSharedSize = importedSizes.some((s) => existingSizes.includes(s));
    if (!hasSharedSize) {
      return `Cross-specification conflict: Imported specification indicates ${importedSizes.join(
        ", "
      )} sqmm, but existing item is ${existingSizes.join(", ")} sqmm.`;
    }
  }

  // 2. Check core counts (e.g., "3 core", "3.5 core", "4 core")
  const coreRegex = /\b(\d+(?:\.\d+)?)\s*(?:c|core|cores)\b/g;
  const importedCores = Array.from(combinedImported.matchAll(coreRegex)).map((m) => m[1]);
  const existingCores = Array.from(combinedExisting.matchAll(coreRegex)).map((m) => m[1]);

  if (importedCores.length > 0 && existingCores.length > 0) {
    const hasSharedCore = importedCores.some((c) => existingCores.includes(c));
    if (!hasSharedCore) {
      return `Core count conflict: Imported indicates ${importedCores.join(
        ", "
      )} Core, but existing item is ${existingCores.join(", ")} Core.`;
    }
  }

  // 3. Check rating / voltage (e.g., "11kv", "33kv", "220v", "415v")
  const voltRegex = /\b(\d+)\s*(?:kv|v|volt)\b/g;
  const importedVolts = Array.from(combinedImported.matchAll(voltRegex)).map((m) => m[1]);
  const existingVolts = Array.from(combinedExisting.matchAll(voltRegex)).map((m) => m[1]);

  if (importedVolts.length > 0 && existingVolts.length > 0) {
    const hasSharedVolt = importedVolts.some((v) => existingVolts.includes(v));
    if (!hasSharedVolt) {
      return `Voltage rating conflict: Imported indicates ${importedVolts.join(
        ", "
      )}V/kV, but existing item is ${existingVolts.join(", ")}V/kV.`;
    }
  }

  return null;
}

/**
 * Intelligent duplicate search across the existing inventory items:
 * 1. Exact Item Code match.
 * 2. Exact Normalized Item Name match with compatible specs.
 * 3. Manufacturer / Model Number match.
 * 4. Fuzzy Name Matching with candidate evaluation.
 */
export async function matchInventoryItem(params: {
  itemCode?: string | null;
  itemName?: string | null;
  category?: string | null;
  unit?: string | null;
  specifications?: string | null;
  manufacturer?: string | null;
  modelNumber?: string | null;
  location?: string | null;
}): Promise<MatchResult> {
  const { itemCode, itemName, specifications, manufacturer, modelNumber } = params;

  // Retrieve active inventory items with their specifications
  const allItems = await prisma.inventoryItem.findMany({
    select: {
      id: true,
      materialRegisterSerialNo: true,
      itemCode: true,
      itemName: true,
      category: true,
      unit: true,
      quantity: true,
      location: true,
      specificationSummary: true,
      manufacturer: true,
      modelNumber: true,
      partNumber: true,
      specifications: {
        select: {
          specificationDefinitionId: true,
          value: true,
          specificationDefinition: { select: { name: true, label: true } },
        },
      },
    },
  });

  // Build a specification summary string for an item for comparison
  function buildSpecSummary(item: (typeof allItems)[0]): string {
    if (!item.specifications || item.specifications.length === 0) return "";
    return item.specifications
      .map((s: any) => `${s.specificationDefinition?.name}:${s.value}`.toLowerCase().trim())
      .sort()
      .join("|");
  }

  // Build spec summary for the incoming data
  const incomingSpecSummary = specifications
    ? Object.entries(specifications)
        .map(([, v]) => v.toLowerCase().trim())
        .sort()
        .join("|")
    : "";

  const candidates: MatchCandidate[] = [];
  const warnings: string[] = [];

  // 1. PRIORITY 1: Exact Item Code Match
  if (itemCode && itemCode.trim()) {
    const cleanCode = itemCode.trim().toUpperCase();
    const exactCodeItem = allItems.find((i) => i.itemCode.toUpperCase() === cleanCode);
    if (exactCodeItem) {
      const specConflict = checkSpecificationConflict(
        itemName || "",
        specifications || undefined,
        exactCodeItem
      );
      if (specConflict) {
        warnings.push(`Warning: Item code '${cleanCode}' matches, but ${specConflict}`);
      }

      const candidate: MatchCandidate = {
        ...exactCodeItem,
        confidence: specConflict ? 0.8 : 1.0,
        matchType: "EXACT_CODE",
        matchReason: `Exact item code match ('${exactCodeItem.itemCode}')`,
        specMismatchWarning: specConflict,
      };

      return {
        bestMatch: candidate,
        matchStatus: "EXACT_CODE",
        confidence: candidate.confidence,
        candidates: [candidate],
        requiresConfirmation: !!specConflict,
        warnings,
      };
    }
  }

  // 2. PRIORITY 2: Exact Normalized Item Name Match (spec-aware)
  if (itemName && itemName.trim()) {
    const normName = normalizeInventoryText(itemName);
    const exactNameMatches = allItems.filter(
      (i) => normalizeInventoryText(i.itemName) === normName
    );

    if (exactNameMatches.length >= 1) {
      // Filter to items whose specification matches (or both have no specs)
      const specMatchedItems = exactNameMatches.filter((match) => {
        const existingSpecSummary = buildSpecSummary(match);
        // If incoming has no specs and existing has no specs → match
        if (!incomingSpecSummary && !existingSpecSummary) return true;
        // If both have specs, they must have at least partial value overlap (not entirely disjoint)
        if (incomingSpecSummary && existingSpecSummary) {
          // Treat as match only if spec summaries are identical (same specification, same item)
          return existingSpecSummary === incomingSpecSummary;
        }
        // One has specs and the other doesn't → ambiguous match, flag for confirmation
        return false;
      });

      const ambiguousItems = exactNameMatches.filter((m) => !specMatchedItems.includes(m));

      if (specMatchedItems.length === 1) {
        const match = specMatchedItems[0];
        const specConflict = checkSpecificationConflict(itemName, specifications || undefined, match);
        if (specConflict) {
          warnings.push(specConflict);
        }

        const candidate: MatchCandidate = {
          ...match,
          confidence: specConflict ? 0.75 : 0.95,
          matchType: "EXACT_NAME",
          matchReason: `Exact normalized name match ('${match.itemName}')`,
          specMismatchWarning: specConflict,
        };

        return {
          bestMatch: candidate,
          matchStatus: specConflict ? "AMBIGUOUS" : "EXACT_NAME",
          confidence: candidate.confidence,
          candidates: [candidate],
          requiresConfirmation: !!specConflict,
          warnings,
        };
      }

      if (specMatchedItems.length === 0 && incomingSpecSummary && exactNameMatches.length > 0) {
        // Same item name but different specification → treat as a new distinct inventory item
        warnings.push(
          `Item name '${itemName}' already exists with different specification(s). A new inventory item with this specification will be created.`
        );
        // Fall through to NEW_ITEM below
      } else if (exactNameMatches.length > 1) {
        // Multiple items with same name
        exactNameMatches.forEach((match) => {
          const specConflict = checkSpecificationConflict(itemName, specifications || undefined, match);
          candidates.push({
            ...match,
            confidence: 0.85,
            matchType: "AMBIGUOUS",
            matchReason: `Multiple items share exact name '${match.itemName}' (${match.location}, ${match.unit})`,
            specMismatchWarning: specConflict,
          });
        });

        return {
          bestMatch: candidates[0],
          matchStatus: "AMBIGUOUS",
          confidence: 0.85,
          candidates,
          requiresConfirmation: true,
          warnings: [
            `Multiple existing inventory items match the name '${itemName}'. Please confirm the exact record.`,
          ],
        };
      }
    }
  }

  // 3. PRIORITY 3: Manufacturer + Model / Part Number Match
  if (modelNumber && modelNumber.trim()) {
    const cleanModel = modelNumber.trim().toLowerCase();
    const modelMatches = allItems.filter(
      (i) =>
        i.modelNumber &&
        (i.modelNumber.trim().toLowerCase() === cleanModel ||
          i.partNumber?.trim().toLowerCase() === cleanModel)
    );

    if (modelMatches.length === 1) {
      const match = modelMatches[0];
      const specConflict = checkSpecificationConflict(itemName || "", specifications || undefined, match);
      const candidate: MatchCandidate = {
        ...match,
        confidence: 0.9,
        matchType: "MODEL_MATCH",
        matchReason: `Matched via model/part number ('${modelNumber}')`,
        specMismatchWarning: specConflict,
      };

      return {
        bestMatch: candidate,
        matchStatus: "EXACT_NAME",
        confidence: 0.9,
        candidates: [candidate],
        requiresConfirmation: false,
        warnings,
      };
    }
  }

  // 4. PRIORITY 4: Fuzzy Name Matching (Levenshtein & Token Similarity)
  if (itemName && itemName.trim()) {
    const targetNorm = normalizeInventoryText(itemName);

    allItems.forEach((item) => {
      const itemNorm = normalizeInventoryText(item.itemName);
      const similarity = calculateTextSimilarity(targetNorm, itemNorm);

      if (similarity >= 0.65) {
        const specConflict = checkSpecificationConflict(
          itemName,
          specifications || undefined,
          item
        );

        candidates.push({
          ...item,
          confidence: Math.round(similarity * 100) / 100,
          matchType: similarity >= 0.85 && !specConflict ? "FUZZY" : "AMBIGUOUS",
          matchReason: `Fuzzy similarity match (${Math.round(similarity * 100)}%) with '${item.itemName}'`,
          specMismatchWarning: specConflict,
        });
      }
    });

    candidates.sort((a, b) => b.confidence - a.confidence);

    if (candidates.length > 0) {
      const topMatch = candidates[0];

      if (topMatch.confidence >= 0.85 && !topMatch.specMismatchWarning) {
        return {
          bestMatch: topMatch,
          matchStatus: "FUZZY",
          confidence: topMatch.confidence,
          candidates: candidates.slice(0, 5),
          requiresConfirmation: true, // Guided confirmation required for fuzzy match
          warnings: [
            `Suggested match based on high name similarity (${Math.round(
              topMatch.confidence * 100
            )}%). Please verify specifications.`,
          ],
        };
      } else {
        return {
          bestMatch: topMatch,
          matchStatus: "AMBIGUOUS",
          confidence: topMatch.confidence,
          candidates: candidates.slice(0, 5),
          requiresConfirmation: true,
          warnings: [
            `Ambiguous match found. Review candidate items or approve as a New Item.`,
          ],
        };
      }
    }
  }

  // 5. NO MATCH FOUND -> Treat as New Item
  return {
    bestMatch: null,
    matchStatus: "NEW_ITEM",
    confidence: 0,
    candidates: [],
    requiresConfirmation: true,
    warnings: ["No duplicate item found in store catalog. Master record will be created on Stock IN."],
  };
}
