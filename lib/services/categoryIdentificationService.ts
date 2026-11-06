import { prisma } from "@/lib/db/prisma";

export interface CategoryCandidateEvaluation {
  name: string;
  score: number;
  reason: string;
}

export interface IdentifiedCategoryResult {
  category: string;
  category1?: string;
  category2?: string;
  category3?: string;
  category4?: string;
  category5?: string;
  categoryNodeId?: string;
  confidence: number;
  matchedRule?: string;
  suggestedUnit?: string;
  hierarchyPath?: string;
  diagnostics?: {
    materialName: string;
    mainCandidates: CategoryCandidateEvaluation[];
    selectedMain: string;
    c1Candidates?: CategoryCandidateEvaluation[];
    selectedC1?: string;
    c2Candidates?: CategoryCandidateEvaluation[];
    selectedC2?: string;
    reason: string;
    isAmbiguous: boolean;
  };
}

/**
 * Standardize text for electrical material category identification:
 * lowercase, trim whitespace, normalize separators, separate attached digits, correct common typos/abbreviations.
 */
export function normalizeMaterialText(text: string | null | undefined): string {
  if (!text) return "";
  let norm = text.toLowerCase().trim();

  // Normalize separators and symbols
  norm = norm.replace(/[_\-\/\\]+/g, " ");
  norm = norm.replace(/[,\(\)\[\]\{\}\*:]/g, " ");
  norm = norm.replace(/(?<!\d)\.|\.(?!\d)/g, " ");
  norm = norm.replace(/\s+/g, " ");

  // Separate numbers attached to words (e.g. Lug7926 -> lug 7926) without breaking single-letter fasteners (M4, M6)
  norm = norm.replace(/\b([a-z]{3,})(\d+)\b/g, "$1 $2");
  norm = norm.replace(/\s+/g, " ");

  // Standard engineering aliases & abbreviations
  norm = norm
    .replace(/\bhex\.?\s*mut\b/g, "hex nut")
    .replace(/\bmut\b/g, "nut")
    .replace(/\bjuction\b/g, "junction")
    .replace(/\btransfomer\b/g, "transformer")
    .replace(/\bcontacter\b/g, "contactor")
    .replace(/\bcabel\b/g, "cable")
    .replace(/\bcr[- ]*m\b/g, "cr m")
    .replace(/\bch\s*\.?\s*hd\b/g, "cheese head")
    .replace(/\bcsk\b/g, "countersunk")
    .replace(/\bht\s+hex\b/g, "ht hex")
    .replace(/\belec\b/g, "electrical")
    .replace(/\bfork[- ]*u\b/g, "fork u")
    .replace(/\bend[- ]*seal(ing)?\b/g, "end sealing")
    .replace(/\baux\s+switch\b/g, "auxiliary switch")
    .replace(/\bdisc\s+type\s+tb\b/g, "disconnect terminal block")
    .replace(/\bnon\s+disc\s+type\s+tb\b/g, "non disconnect terminal block")
    .replace(/\bnon\s+disc\b/g, "non disconnect")
    .replace(/\btb\b/g, "terminal block")
    .replace(/\bjb\b/g, "junction box")
    .replace(/\bdb\b/g, "distribution board")
    .replace(/\bfrls\b/g, "frls wire");

  return norm.trim();
}

/**
 * Polysemic words that need contextual protection
 */
export const GENERIC_POLYSEMIC_WORDS = new Set([
  "switch", "switches",
  "cable", "cables",
  "terminal", "terminals",
  "box", "boxes",
  "wire", "wires",
  "nut", "nuts",
  "bolt", "bolts",
  "bracket", "brackets",
  "connector", "connectors",
  "holder", "holders",
  "plate", "plates",
  "relay", "relays",
  "socket", "sockets",
  "gland", "glands",
  "sleeve", "sleeves",
  "screw", "screws",
  "clamp", "clamps",
  "clip", "clips"
]);

export interface NodeItem {
  id: string;
  name: string;
  level: number;
  parentId: string | null;
  path?: string[];
}

/**
 * Main Progressive Universal Database-Driven Classification Engine.
 *
 * 1. Checks specific technical intent (Timer, Relay, RCCB, Contactor, Breaker Mechanism, Fasteners, Glands, Ferrules, Earthing, etc.)
 * 2. Matches against complete Database Category Tree (Level 0 through Level 5)
 * 3. Builds the complete hierarchy chain [Root -> L1 -> L2 -> ...]
 * 4. Verifies database IDs and hierarchy consistency
 * 5. Handles live partial-name detection (e.g. "Timer", "Analog Timer", "HT Hex", "Ferrule", "Junction", "Earthing")
 */
export async function identifyCategoryFromMaterialName(
  materialName: string
): Promise<IdentifiedCategoryResult | null> {
  const normalized = normalizeMaterialText(materialName);
  if (!normalized || normalized.length < 2) return null;

  // Generic non-descriptive single tokens that cannot establish an electrical category alone
  const AMBIGUOUS_WORDS = new Set([
    "item", "material", "spare", "spares", "component", "general", "accessories",
    "box", "cover", "plate", "fitting", "part", "kit", "piece", "loose", "sample"
  ]);

  const rawTokens = normalized.split(/\s+/).filter((t) => t.length > 1);
  if (rawTokens.length === 1 && AMBIGUOUS_WORDS.has(rawTokens[0])) {
    return null;
  }

  // Fetch all active category nodes from database
  const allNodes: NodeItem[] = await prisma.categoryNode.findMany({
    where: { isActive: true },
    select: { id: true, name: true, level: true, parentId: true },
    orderBy: [{ level: "asc" }, { sortOrder: "asc" }]
  });

  if (!allNodes || allNodes.length === 0) {
    return null;
  }

  const nodeMap = new Map<string, NodeItem>();
  allNodes.forEach((n) => nodeMap.set(n.id, n));

  // Helper to get full path chain from any node up to root
  const getHierarchyChain = (leafNode: NodeItem): NodeItem[] => {
    const chain: NodeItem[] = [leafNode];
    let curr = leafNode;
    while (curr.parentId) {
      const parent = nodeMap.get(curr.parentId);
      if (parent) {
        chain.unshift(parent);
        curr = parent;
      } else {
        break;
      }
    }
    return chain;
  };

  // Helper to build result from leaf or target node
  const buildResult = (
    targetNode: NodeItem,
    confidence: number,
    matchedRule: string,
    specificLeaf?: NodeItem
  ): IdentifiedCategoryResult => {
    const chain = getHierarchyChain(specificLeaf || targetNode);
    const root = chain[0];
    const c1 = chain.length > 1 ? chain[1] : undefined;
    const c2 = chain.length > 2 ? chain[2] : undefined;
    const c3 = chain.length > 3 ? chain[3] : undefined;
    const c4 = chain.length > 4 ? chain[4] : undefined;
    const c5 = chain.length > 5 ? chain[5] : undefined;

    const leafId = (specificLeaf || chain[chain.length - 1]).id;
    const hierarchyPath = chain.map((n) => n.name).join(" > ");
    const suggestedUnit = suggestUnitFromMaterial(normalized, root.name);

    return {
      category: root.name,
      category1: c1?.name,
      category2: c2?.name,
      category3: c3?.name,
      category4: c4?.name,
      category5: c5?.name,
      categoryNodeId: leafId,
      confidence: Math.min(1.0, Math.max(0.5, confidence)),
      matchedRule,
      suggestedUnit,
      hierarchyPath,
      diagnostics: {
        materialName,
        mainCandidates: [{ name: root.name, score: Math.round(confidence * 100), reason: matchedRule }],
        selectedMain: root.name,
        selectedC1: c1?.name,
        selectedC2: c2?.name,
        reason: matchedRule,
        isAmbiguous: false,
      },
    };
  };

  // =========================================================================
  // SECTION 1: SPECIFIC TECHNICAL INTENT & DOMAIN GUARDS
  // Resolves core electrical equipment and prevents cross-discipline collisions
  // =========================================================================

  // 1. TIMER SWITCHES / TIMERS (e.g. "Analog Timer Switch", "Digital Timer", "Timer 24V", "Timer")
  // In the DB category master, Timer is Level 1 under "Contactor,fuses, Panel and Accessories"
  if (/\b(timer|timers)\b/i.test(normalized)) {
    const timerNode = allNodes.find(
      (n) => n.level === 1 && n.name.toLowerCase() === "timer"
    );
    if (timerNode) {
      return buildResult(timerNode, 0.98, "electrical_timer_intent");
    }
  }

  // 2. RCCB / RESIDUAL CURRENT CIRCUIT BREAKER
  if (/\b(rccb|rcd|elcb|residual\s+current)\b/i.test(normalized)) {
    const rccbNode = allNodes.find(
      (n) => n.name.toLowerCase() === "rccb" || n.name.toLowerCase().includes("residual current device (rccb)")
    );
    if (rccbNode) {
      return buildResult(rccbNode, 0.98, "rccb_circuit_protection");
    }
  }

  // 3. FUSE LINKS & FUSE BASES
  if (/\b(fuse\s*base|control\s+fuse\s+base)\b/i.test(normalized)) {
    const fuseBaseNode = allNodes.find(
      (n) => n.name.toLowerCase() === "fuse bases" || n.name.toLowerCase() === "control fuse base"
    );
    if (fuseBaseNode) {
      return buildResult(fuseBaseNode, 0.98, "fuse_base_intent");
    }
  }
  if (/\b(fuse\s*link|bs\s+type\s+fuse\s+link|hrc\s+fuse)\b/i.test(normalized)) {
    const fuseLinkNode = allNodes.find(
      (n) => n.name.toLowerCase() === "bs type fuse link" || n.name.toLowerCase() === "fuse links"
    );
    if (fuseLinkNode) {
      return buildResult(fuseLinkNode, 0.98, "fuse_link_intent");
    }
  }

  // 4. INTERFACE RELAYS & CONTROL RELAYS (e.g. "CR-MO24DC4 pluggable inter face relay", "pluggable relay")
  if (/\b(inter\s*face\s+relay|pluggable\s+(inter\s*face\s+)?relay|cr[- ]*m)\b/i.test(normalized)) {
    const interfaceRelayNode = allNodes.find(
      (n) => n.name.toLowerCase() === "interface relays" || n.name.toLowerCase().includes("interface relay")
    );
    if (interfaceRelayNode) {
      return buildResult(interfaceRelayNode, 0.98, "interface_relay_intent");
    }
  }
  if (/\b(auxiliary\s+relay|control\s+relay)\b/i.test(normalized)) {
    const auxRelayNode = allNodes.find(
      (n) => n.name.toLowerCase() === "auxiliary relays"
    );
    if (auxRelayNode) {
      return buildResult(auxRelayNode, 0.98, "auxiliary_relay_intent");
    }
  }

  // 5. CIRCUIT BREAKER ACCESSORIES / RACKING / MOTORIZED BREAKERS / AUX SWITCHES
  // e.g. "33KV VD4 Cable stem 64 pin motorized", "Motorised VDA Mechanism", "Closing Coil", "Limit Switch Bracket Motorised Breaker"
  const isBreakerAccessory =
    /\b(cable\s+stem|vd4|vda|vda\s+mechanism|motoris(ed|e)\s+breaker|racking|rack[- ]*in|rack[- ]*out|shunt\s+trip|closing\s+coil|tripping\s+coil)\b/i.test(normalized) ||
    (/\b(circuit\s+breaker|breaker|vcb|acb)\b/i.test(normalized) && /\b(bracket|stem|spares|accessory|accessories|pin|coil|mechanism)\b/i.test(normalized));

  if (isBreakerAccessory) {
    if (/\b(motoris(ed|e)|vda|cable\s+stem|stem|racking)\b/i.test(normalized)) {
      const vdaNode = allNodes.find((n) => n.name.toLowerCase() === "motorised vda mechanism");
      if (vdaNode) return buildResult(vdaNode, 0.98, "breaker_accessory_vda");
    }
    const cbaNode = allNodes.find((n) => n.name.toLowerCase() === "circuit breaker accessories");
    if (cbaNode) return buildResult(cbaNode, 0.95, "breaker_accessory_general");
  }

  // Auxiliary switch for breaker
  if (/\baux(iliary)?\s+switch\b/i.test(normalized)) {
    const auxSwitchNode = allNodes.find((n) => n.name.toLowerCase() === "auxiliary switch" || n.name.toLowerCase() === "auxiliary switches");
    if (auxSwitchNode) return buildResult(auxSwitchNode, 0.98, "auxiliary_switch_intent");
  }

  // Limit switch (non-bracket)
  if (/\blimit\s+switch\b/i.test(normalized) && !/\b(bracket|mounting)\b/i.test(normalized)) {
    const limitSwitchNode = allNodes.find((n) => n.name.toLowerCase() === "limit switches" || n.name.toLowerCase() === "lever limit switch");
    if (limitSwitchNode) return buildResult(limitSwitchNode, 0.98, "limit_switch_intent");
  }

  // 6. TERMINAL BLOCKS & PANEL WIRING
  // e.g. "DCT 2.5-2*2, 2IN 2OUT, Non disc type TB", "End Plate for DCT 2.5", "GMH10-Terminal strip carrier"
  if (/\b(terminal\s+strip\s+carrier|gmh\s*10)\b/i.test(normalized)) {
    const carrierNode = allNodes.find((n) => n.name.toLowerCase() === "terminal strip carrier" || n.name.toLowerCase() === "terminal strip carriers");
    if (carrierNode) return buildResult(carrierNode, 0.98, "terminal_strip_carrier_intent");
  }
  if (/\bend\s+plate\b/i.test(normalized) && /\b(tb|terminal|dct)\b/i.test(normalized)) {
    const endPlateNode = allNodes.find((n) => n.name.toLowerCase() === "terminal block end plate" || n.name.toLowerCase() === "end plates");
    if (endPlateNode) return buildResult(endPlateNode, 0.98, "tb_end_plate_intent");
  }
  if (/\b(non\s*disc(onnect)?(\s+type)?\s+tb|non\s*disconnect\s+terminal\s+block)\b/i.test(normalized)) {
    const nonDiscNode = allNodes.find((n) => n.name.toLowerCase() === "non-disconnect terminal block" || n.name.toLowerCase() === "non-disconnect terminal blocks");
    if (nonDiscNode) return buildResult(nonDiscNode, 0.98, "tb_non_disconnect_intent");
  }
  if (/\b(disc(onnect)?(\s+type)?\s+tb|disconnect\s+terminal\s+block|knife\s+disconnect|slide\s+disconnect)\b/i.test(normalized)) {
    const discNode = allNodes.find((n) => n.name.toLowerCase() === "disconnect terminal blocks" || n.name.toLowerCase().includes("disconnect terminal block"));
    if (discNode) return buildResult(discNode, 0.98, "tb_disconnect_intent");
  }

  // 7. EARTHING MATERIALS
  // e.g. "chemical bag 25 kg", "bentonite", "GI strip 50x6 mm", "earthing pipe 1.5*7 ft"
  if (/\b(chemical\s+bag|earthing\s+compound|bentonite|compound\s+bag)\b/i.test(normalized)) {
    const compoundNode = allNodes.find((n) => n.name.toLowerCase() === "earthing compound" || n.name.toLowerCase() === "earthing compounds");
    if (compoundNode) return buildResult(compoundNode, 0.98, "earthing_compound_intent");
  }
  if (/\b(earthing\s+pipe|earth(ing)?\s+pipe|pipe\s+electrode|earth(ing)?\s+electrode)\b/i.test(normalized)) {
    // Prefer Earthing Material > Earthing Electrode
    const electrodeNode = allNodes.find(
      (n) => (n.name.toLowerCase() === "earthing electrode" || n.name.toLowerCase() === "earthing electrodes") &&
             nodeMap.get(n.parentId || "")?.name === "Earthing Material"
    ) || allNodes.find((n) => n.name.toLowerCase() === "earthing electrode" || n.name.toLowerCase() === "earthing electrodes");
    if (electrodeNode) return buildResult(electrodeNode, 0.98, "earthing_electrode_intent");
  }
  if (/\b(gi\s+strip|earth(ing)?\s+strip|copper\s+strip)\b/i.test(normalized)) {
    const stripNode = allNodes.find((n) => n.name.toLowerCase() === "gi earthing strip" || n.name.toLowerCase() === "earthing strip" || n.name.toLowerCase() === "earthing strips");
    if (stripNode) return buildResult(stripNode, 0.98, "earthing_strip_intent");
  }

  // 8. FASTENERS & HARDWARE
  // e.g. "HT Hex.Mut M6", "Plain Washer M6", "CH . HD Screw M4*12", "Hex Socket Head CSK"
  if (/\b(ht\s+hex(\s+nut)?|high\s+tensile\s+nut|ht\s+nut)\b/i.test(normalized)) {
    const htHexNutNode = allNodes.find((n) => n.name.toLowerCase() === "ht hex nut" || n.name.toLowerCase() === "ht nuts");
    if (htHexNutNode) return buildResult(htHexNutNode, 0.98, "ht_hex_nut_intent");
  }
  if (/\b(plain\s+washer|flat\s+washer)\b/i.test(normalized)) {
    const plainWasherNode = allNodes.find((n) => n.name.toLowerCase() === "plain washer" || n.name.toLowerCase() === "plain washers");
    if (plainWasherNode) return buildResult(plainWasherNode, 0.98, "plain_washer_intent");
  }
  if (/\b(spring\s+washer|lock\s+washer)\b/i.test(normalized)) {
    const springWasherNode = allNodes.find((n) => n.name.toLowerCase() === "spring washer" || n.name.toLowerCase() === "spring washers");
    if (springWasherNode) return buildResult(springWasherNode, 0.98, "spring_washer_intent");
  }
  if (/\b(csk|countersunk)\b/i.test(normalized)) {
    const cskNode = allNodes.find((n) => n.name.toLowerCase() === "hex socket csk screw" || n.name.toLowerCase() === "countersunk screws");
    if (cskNode) return buildResult(cskNode, 0.98, "csk_screw_intent");
  }
  if (/\b(cheese\s+head|ch\s+hd|machine\s+screw|pan\s+head)\b/i.test(normalized)) {
    const machineScrewNode = allNodes.find((n) => n.name.toLowerCase() === "pan head machine screw" || n.name.toLowerCase() === "machine screws");
    if (machineScrewNode) return buildResult(machineScrewNode, 0.98, "machine_screw_intent");
  }

  // 9. CABLE ACCESSORIES: FERRULES, SLEEVES & GLANDS
  // e.g. "ferrule set", "ferrule", "Lettered Ferrules", "Cable Glands", "Sleeve Female 1.5 sqmm"
  if (/\b(sleeve|sleeves|heat\s+shrink)\b/i.test(normalized)) {
    if (/\bfemale\s+sleeve\b/i.test(normalized) || /\bsleeve\s+female\b/i.test(normalized)) {
      const femaleSleeveNode = allNodes.find((n) => n.name.toLowerCase() === "female sleeve");
      if (femaleSleeveNode) return buildResult(femaleSleeveNode, 0.98, "female_sleeve_intent");
    }
    const sleeveNode = allNodes.find((n) => n.name.toLowerCase() === "cable sleeves");
    if (sleeveNode) return buildResult(sleeveNode, 0.98, "cable_sleeve_intent");
  }
  if (/\b(ferrule\s+set|ferrule|ferrules)\b/i.test(normalized) && !/\bend\s+sealing\s+lug\b/i.test(normalized)) {
    const ferruleNode = allNodes.find((n) => n.name.toLowerCase() === "wire ferrule set" || n.name.toLowerCase() === "ferrules" || n.name.toLowerCase() === "ferrule markers");
    if (ferruleNode) return buildResult(ferruleNode, 0.98, "ferrule_intent");
  }
  if (/\b(cable\s+gland|gland|glands|double\s+compression\s+gland)\b/i.test(normalized)) {
    if (/\b(brass|double\s+compression)\b/i.test(normalized)) {
      const doubleGlandNode = allNodes.find((n) => n.name.toLowerCase() === "brass double compression gland");
      if (doubleGlandNode) return buildResult(doubleGlandNode, 0.98, "double_compression_gland_intent");
    }
    const glandNode = allNodes.find((n) => n.name.toLowerCase() === "cable glands" || n.name.toLowerCase() === "gland");
    if (glandNode) return buildResult(glandNode, 0.98, "cable_gland_intent");
  }

  // 10. JUNCTION BOXES (DISTRIBUTION VS HOUSE WIRING)
  // If user enters "Junction Box" or "Weatherproof Junction Box"
  if (/\b(junction\s+box|jb)\b/i.test(normalized)) {
    if (/\b(weatherproof|weather\s+proof)\b/i.test(normalized)) {
      const wpNode = allNodes.find((n) => n.name.toLowerCase() === "weatherproof junction box");
      if (wpNode) return buildResult(wpNode, 0.98, "weatherproof_jb_intent");
    }
    // Prefer Electrical Panels & Distribution > Junction Boxes
    const jbNode = allNodes.find(
      (n) => n.name.toLowerCase() === "junction boxes" && n.level === 1
    );
    if (jbNode) return buildResult(jbNode, 0.95, "junction_box_distribution_intent");
  }

  // 11. HOUSE WIRING SWITCHES & ACCESSORIES
  // e.g. "6 Amp Switch Penta Modular", "Modular Wall Switch"
  if (/\b(modular\s+switch|penta\s+modular|wall\s+switch|piano\s+switch|gang\s+switch)\b/i.test(normalized)) {
    const houseSwitchNode = allNodes.find(
      (n) => n.name.toLowerCase() === "switch" && n.parentId && nodeMap.get(n.parentId)?.name === "House Wiring Material"
    );
    if (houseSwitchNode) return buildResult(houseSwitchNode, 0.98, "house_wiring_switch_intent");
  }

  // 12. TOOLS: TWEEZERS / PRECISION HAND TOOLS
  // e.g. "5 in 1 Tweezer set", "ESD Tweezers", "Precision Tweezer"
  if (/\b(tweezer|tweezers)\b/i.test(normalized)) {
    const handToolNode = allNodes.find(
      (n) => n.name.toLowerCase() === "electrical hand tools" && nodeMap.get(n.parentId || "")?.name === "Tools & Maintenance Accessories"
    );
    if (handToolNode) {
      const res = buildResult(handToolNode, 0.98, "electrical_hand_tool_tweezer");
      res.suggestedUnit = "Sets";
      return res;
    }
  }

  // =========================================================================
  // SECTION 2: UNIVERSAL DATABASE HIERARCHY MATCHING ENGINE
  // Searches ALL levels of CategoryNode (Level 0, 1, 2, 3...) for partial & compound matches
  // =========================================================================

  interface ScoredCandidate {
    node: NodeItem;
    score: number;
    matchType: string;
  }

  const candidates: ScoredCandidate[] = [];
  const words = normalized.split(/\s+/).filter((w) => w.length > 1);

  for (const node of allNodes) {
    const nodeNorm = normalizeMaterialText(node.name);
    if (!nodeNorm || nodeNorm.length < 2) continue;

    let score = 0;
    let matchType = "";

    // 1. Exact match with node name (+300)
    if (nodeNorm === normalized) {
      score += 300;
      matchType = "exact_node_name";
    }
    // 2. Compound substring match: node name contained in normalized input (+200)
    else if (nodeNorm.length >= 3 && normalized.includes(nodeNorm)) {
      score += 200 + nodeNorm.length * 5;
      matchType = "compound_substring_in_input";
    }
    // 3. Normalized input contained in node name (for live partial typing, e.g. "analog timer", "timer") (+180)
    else if (normalized.length >= 3 && nodeNorm.includes(normalized)) {
      score += 180 + normalized.length * 5;
      matchType = "partial_input_in_node";
    }
    // 4. Word-token matching
    else {
      const nodeWords = nodeNorm.split(/\s+/).filter((w) => w.length > 2);
      let matchedWords = 0;
      for (const nw of nodeWords) {
        if (words.some((w) => w === nw || (w.length >= 4 && (nw.startsWith(w) || w.startsWith(nw))))) {
          matchedWords++;
        }
      }
      if (matchedWords > 0) {
        // Guard against polysemic words scoring alone
        const onlyPolysemic = nodeWords.every((nw) => GENERIC_POLYSEMIC_WORDS.has(nw));
        if (!onlyPolysemic || matchedWords >= 2) {
          score += matchedWords * 60;
          matchType = `token_match_${matchedWords}`;
        }
      }
    }

    if (score > 0) {
      // Level depth bonus: deeper specific child nodes (Level 2 or 1) are more informative than generic Level 0
      score += node.level * 15;

      candidates.push({
        node,
        score,
        matchType,
      });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    // High confidence threshold (>= 120)
    if (best.score >= 120) {
      const confidence = Math.min(0.99, best.score / 350);
      return buildResult(best.node, confidence, `db_master_match:${best.matchType}`);
    }
  }

  // Return null if ambiguous or low confidence
  return null;
}

/**
 * Material-based UOM Suggestion Engine.
 * Analyzes material description and technical specification to suggest the most appropriate UOM.
 * Always allows manual override.
 */
export function suggestUnitFromMaterial(
  normalized: string,
  category?: string
): string {
  // 1. Full Coil (electrical cables, wires, winding coils)
  if (/\b(full\s+coil|in\s+coil|coils?)\b/i.test(normalized)) {
    return "Coils";
  }

  // 2. Full Drum (large cables, bulk oil)
  if (/\b(drums?)\b/i.test(normalized)) {
    return "Drums";
  }

  // 3. Liquid, Oil & Chemicals
  if (
    /\b(transformer\s+oil|engine\s+oil|lubricating\s+oil|lube\s+oil|switchgear\s+oil|coolant|electrolyte|distilled\s+water|cleaning\s+chemical|thinner|varnish|insulating\s+varnish)\b/i.test(
      normalized
    )
  ) {
    if (/\b(ml|millilitre|milliliter)\b/i.test(normalized)) return "Milliliters";
    if (/\b(can|cans)\b/i.test(normalized)) return "Cans";
    if (/\b(drum|drums)\b/i.test(normalized)) return "Drums";
    if (/\b(btl|bottle|bottles)\b/i.test(normalized)) return "Bottles";
    if (/\b(jar|jars)\b/i.test(normalized)) return "Jars";
    return "Liters";
  }

  // 4. Grease
  if (/\bgrease\b/i.test(normalized)) {
    if (/\b(can|cans)\b/i.test(normalized)) return "Cans";
    if (/\b(ltr|litre|liter)\b/i.test(normalized)) return "Liters";
    return "Kilograms";
  }

  // 5. Structural Steel / Heavy metal measured by weight
  if (
    /\b(structural\s+steel|steel\s+angle|channel\s+iron|ms\s+plate|shell\s+plate|steel\s+beam|girder|ms\s+flat|copper\s+busbar)\b/i.test(
      normalized
    )
  ) {
    if (/\b(mt|metric\s+tonne|tonne|ton)\b/i.test(normalized)) return "Metric Tonnes";
    if (/\b(qtl|quintal)\b/i.test(normalized)) return "Quintals";
    return "Kilograms";
  }

  // 6. Bulk Chemical / Cement / Earthing Compound in bags
  if (/\b(earthing\s+compound|chemical\s+compound|bentonite|cement)\b/i.test(normalized)) {
    if (/\b(bag|bags)\b/i.test(normalized)) return "Bags";
    return "Kilograms";
  }

  // 7. Gasket supplied in pairs
  if (/\b(gasket|flange\s+gasket)\b/i.test(normalized) && /\b(pair|pairs|prs)\b/i.test(normalized)) {
    return "Pairs";
  }

  // 8. Kits (Cable Termination Kit, Jointing Kit, Timing Kit, CRM Kit)
  if (
    /\b(termination\s+kit|jointing\s+kit|straight\s+joint\s+kit|straight\s+through\s+joint|repair\s+kit|timing\s+kit|crm\s+kit|kit)\b/i.test(
      normalized
    )
  ) {
    return "Kits";
  }

  // 9. Complete Breaker Mechanism / Assembly
  if (/\b(breaker\s+mechanism|operating\s+mechanism|vda\s+mechanism|drawout\s+mechanism)\b/i.test(normalized)) {
    if (/\b(assy|assembly)\b/i.test(normalized)) return "Assemblies";
    return "Sets";
  }

  // 10. Bulk Cables & Wires (measured by length/distance if not coil/drum)
  const isTerminationOrAccessory = /\b(lug|lugs|ferrule|ferrules|gland|tie|marker|sleeve)\b/i.test(normalized);
  if (
    !isTerminationOrAccessory &&
    /\b(power\s+cable|control\s+cable|instrumentation\s+cable|frls\s+wire|flexible\s+wire|single\s+core\s+wire|multicore\s+cable|conductor|gi\s+wire|stay\s+wire)\b/i.test(
      normalized
    )
  ) {
    if (/\b(km|kilometer|kilometre)\b/i.test(normalized)) return "Kilometers";
    return "Meters";
  }

  // 11. Earthing strip / GI strip (measured in meters unless piece/weight)
  if (/\b(earthing\s+strip|gi\s+strip|copper\s+strip)\b/i.test(normalized) && !/\b(kg|weight)\b/i.test(normalized)) {
    return "Meters";
  }

  // 12. Rolls (insulation tape, teflon, warning tape, kaccha tape)
  if (/\b(insulation\s+tape|teflon\s+tape|pvc\s+tape|kaccha\s+tape|warning\s+tape|roll)\b/i.test(normalized)) {
    return "Rolls";
  }

  // 13. Packs & Packets
  if (/\b(pack|pac)\b/i.test(normalized)) {
    return "PAC";
  }
  if (/\b(packet|packets|pkt)\b/i.test(normalized)) {
    return "Packets";
  }

  // 14. Boxes
  if (/\b(box\s+of|boxes)\b/i.test(normalized) && !/\b(junction\s+box|gang\s+box)\b/i.test(normalized)) {
    return "Boxes";
  }

  // 15. Discrete electrical, mechanical, hardware items
  if (
    /\b(nut|bolt|washer|screw|fastener|csk|relay|mcb|mccb|vcb|acb|fuse|switch|isolator|insulator|disc\s+insulator|pin\s+insulator|post\s+insulator|light|lamp|bulb|plate|socket|contactor|clamp|meter|terminal\s+block|lug|timer)\b/i.test(
      normalized
    ) ||
    category === "Fasteners & Hardware" ||
    category === "Switchgear & Protection" ||
    category === "Lighting Fixture" ||
    category === "House Wiring Material" ||
    category === "Cable Termination Accessories" ||
    category === "Contactor,fuses, Panel and Accessories"
  ) {
    return "Numbers";
  }

  return "Numbers";
}
