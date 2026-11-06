import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding NML Electric IMS database...");

  // 1. Initial Admin User from Environment Variables
  const adminEmail = process.env.ADMIN_EMAIL || "admin@nmlelectric.in";
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!adminPassword) {
    throw new Error(
      "Security Error: ADMIN_INITIAL_PASSWORD environment variable is not set. An initial admin password must be explicitly provided in your environment."
    );
  }
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        employeeId: "EMP-ADMIN-001",
        name: "System Administrator",
        email: adminEmail,
        passwordHash: passwordHash,
        department: "Electrical Maintenance",
        role: Role.ADMIN,
        isActive: true,
      },
    });
    console.log(`Created initial Admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user ${adminEmail} already exists.`);
  }

  // 2. Units & Locations
  const units = [
    { name: "Meters", symbol: "m" },
    { name: "Numbers", symbol: "Nos" },
    { name: "Kilograms", symbol: "Kg" },
    { name: "Sets", symbol: "Set" },
    { name: "Rolls", symbol: "Roll" },
    { name: "Liters", symbol: "L" },
  ];

  for (const u of units) {
    await prisma.unitMaster.upsert({
      where: { name: u.name },
      update: { symbol: u.symbol },
      create: { name: u.name, symbol: u.symbol },
    });
  }

  const locations = [
    "Pagar Substation",
    "Sikri Electrical Store Room",
  ];

  for (const loc of locations) {
    await prisma.locationMaster.upsert({
      where: { name: loc },
      update: {},
      create: { name: loc },
    });
  }

  // 3. Exact 16 Approved Top-Level Categories (Level 0)
  const topCategories = [
    "Measuring Instrument",
    "Cable",
    "Contactor,fuses, Panel and Accessories",
    "Motor and Pump",
    "House Wiring Material",
    "Lighting Fixture",
    "Earthing Material",
    "Panel and JB",
    "Fire Fighting Accessories",
    "Charger_Accesories",
    "Power Cable Acc",
    "Regular Consumable",
    "Switchgear Accessories",
    "Energy Meter",
    "220 kv Accsories",
    "Transformer Accessories",
  ];

  const nodeMap = new Map<string, string>(); // path key -> id

  for (let i = 0; i < topCategories.length; i++) {
    const catName = topCategories[i];
    let node = await prisma.categoryNode.findFirst({
      where: { name: catName, level: 0, parentId: null },
    });

    if (!node) {
      node = await prisma.categoryNode.create({
        data: {
          name: catName,
          level: 0,
          sortOrder: i + 1,
          isActive: true,
        },
      });
    }
    nodeMap.set(catName, node.id);
  }

  // Helper to ensure child node exists
  async function ensureChild(parentPathKey: string, childName: string, level: number, sortOrder: number = 1): Promise<string> {
    const parentId = nodeMap.get(parentPathKey);
    if (!parentId) throw new Error(`Parent path key ${parentPathKey} not found`);

    const fullPathKey = `${parentPathKey} > ${childName}`;
    let node = await prisma.categoryNode.findFirst({
      where: { name: childName, parentId: parentId, level: level },
    });

    if (!node) {
      node = await prisma.categoryNode.create({
        data: {
          name: childName,
          parentId: parentId,
          level: level,
          sortOrder: sortOrder,
          isActive: true,
        },
      });
    }
    nodeMap.set(fullPathKey, node.id);
    return node.id;
  }

  // -------------------------------------------------------------
  // CABLE BRANCH HIERARCHY & SPECIFICATION OPTIONS
  // -------------------------------------------------------------
  const cableCat1 = ["33 KV", "11 KV", "LT", "OTHERS Cable"];
  const cableCat2 = ["PVC", "XLPE", "EPR"];
  const cableCat3 = ["Armoured", "Non Armoured"];

  const coreOptions = ["1 Core", "2 Core", "3 Core", "3.5 Core", "4 Core", "Multi Core"];
  const sizeOptions = [
    "1.5 sq mm", "2.5 sq mm", "4 sq mm", "6 sq mm", "10 sq mm", "16 sq mm",
    "25 sq mm", "35 sq mm", "50 sq mm", "70 sq mm", "95 sq mm", "120 sq mm",
    "150 sq mm", "185 sq mm", "240 sq mm", "300 sq mm", "400 sq mm"
  ];

  for (let c1Idx = 0; c1Idx < cableCat1.length; c1Idx++) {
    const c1 = cableCat1[c1Idx];
    await ensureChild("Cable", c1, 1, c1Idx + 1);

    for (let c2Idx = 0; c2Idx < cableCat2.length; c2Idx++) {
      const c2 = cableCat2[c2Idx];
      await ensureChild(`Cable > ${c1}`, c2, 2, c2Idx + 1);

      for (let c3Idx = 0; c3Idx < cableCat3.length; c3Idx++) {
        const c3 = cableCat3[c3Idx];
        const leafId = await ensureChild(`Cable > ${c1} > ${c2}`, c3, 3, c3Idx + 1);

        // Attach dynamic specification definitions for No of Core and Size
        let spec1 = await prisma.specificationDefinition.findFirst({
          where: { categoryNodeId: leafId, name: "No of Core" },
        });
        if (!spec1) {
          spec1 = await prisma.specificationDefinition.create({
            data: {
              categoryNodeId: leafId,
              name: "No of Core",
              label: "No of Core",
              dataType: "SELECT",
              required: false,
              sortOrder: 1,
            },
          });
        }

        // Seed Core Options
        for (let idx = 0; idx < coreOptions.length; idx++) {
          const val = coreOptions[idx];
          const opt = await prisma.specificationOption.findFirst({
            where: { specificationDefinitionId: spec1.id, value: val },
          });
          if (!opt) {
            await prisma.specificationOption.create({
              data: {
                specificationDefinitionId: spec1.id,
                value: val,
                sortOrder: idx + 1,
              },
            });
          }
        }

        let spec2 = await prisma.specificationDefinition.findFirst({
          where: { categoryNodeId: leafId, name: "Size" },
        });
        if (!spec2) {
          spec2 = await prisma.specificationDefinition.create({
            data: {
              categoryNodeId: leafId,
              name: "Size",
              label: "Size",
              dataType: "SELECT",
              required: false,
              sortOrder: 2,
            },
          });
        }

        // Seed Size Options
        for (let idx = 0; idx < sizeOptions.length; idx++) {
          const val = sizeOptions[idx];
          const opt = await prisma.specificationOption.findFirst({
            where: { specificationDefinitionId: spec2.id, value: val },
          });
          if (!opt) {
            await prisma.specificationOption.create({
              data: {
                specificationDefinitionId: spec2.id,
                value: val,
                sortOrder: idx + 1,
              },
            });
          }
        }
      }
    }
  }

  // -------------------------------------------------------------
  // LIGHTING FIXTURE (HIERARCHY FOR CATEGORY 1 & CATEGORY 2 WATTAGE)
  // Level 0: Lighting Fixture
  // Level 1: Flood Light, Street Light, Tube Light, Bulb, Down Light Round, Panel Light, Solar Street Light
  // Level 2: Wattage options / Wattage manual entry
  // -------------------------------------------------------------
  const lfNodeId = nodeMap.get("Lighting Fixture");
  if (lfNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: lfNodeId },
    });
  }

  // 1. Flood Light
  await ensureChild("Lighting Fixture", "Flood Light", 1, 1);
  const floodWattages = ["50W", "100W", "120W", "200W", "300W", "400W", "500W", "Others"];
  for (let j = 0; j < floodWattages.length; j++) {
    await ensureChild("Lighting Fixture > Flood Light", floodWattages[j], 2, j + 1);
  }

  // 2. Street Light
  await ensureChild("Lighting Fixture", "Street Light", 1, 2);
  const streetWattages = ["100W", "120W", "200W", "Others"];
  for (let j = 0; j < streetWattages.length; j++) {
    await ensureChild("Lighting Fixture > Street Light", streetWattages[j], 2, j + 1);
  }

  // 3. Tube Light
  await ensureChild("Lighting Fixture", "Tube Light", 1, 3);
  const tubeWattages = ["20W", "40W", "Others"];
  for (let j = 0; j < tubeWattages.length; j++) {
    await ensureChild("Lighting Fixture > Tube Light", tubeWattages[j], 2, j + 1);
  }

  // 4. Bulb
  await ensureChild("Lighting Fixture", "Bulb", 1, 4);
  await ensureChild("Lighting Fixture > Bulb", "Wattage", 2, 1);

  // 5. Down Light Round
  await ensureChild("Lighting Fixture", "Down Light Round", 1, 5);
  const downWattages = ["12W", "15W", "18W", "22W", "36W", "Others"];
  for (let j = 0; j < downWattages.length; j++) {
    await ensureChild("Lighting Fixture > Down Light Round", downWattages[j], 2, j + 1);
  }

  // 6. Panel Light
  await ensureChild("Lighting Fixture", "Panel Light", 1, 6);
  await ensureChild("Lighting Fixture > Panel Light", "Wattage", 2, 1);

  // 7. Solar Street Light
  await ensureChild("Lighting Fixture", "Solar Street Light", 1, 7);
  await ensureChild("Lighting Fixture > Solar Street Light", "Wattage", 2, 1);

  // -------------------------------------------------------------
  // HOUSE WIRING MATERIAL
  // -------------------------------------------------------------
  const hwCat1 = [
    "Board", "Capacitor", "Casing Capping", "Ceiling Rose", "Conduit pipe&bend",
    "Flexible pipe", "Holder", "Junction Box", "MCB Box", "PlugTop", "Regulator",
    "Scew,kanti_Others", "Socket", "Switch", "MCB,RCB", "CaLL bELL", "Blanker", "Fans"
  ];

  for (let i = 0; i < hwCat1.length; i++) {
    await ensureChild("House Wiring Material", hwCat1[i], 1, i + 1);
  }

  // Board Cat 2
  const boardCat2 = ["Modular Box", "Non-Modular Box", "Modular Plate", "Non-Modular Plate", "Distribution Board", "Sheet Board"];
  for (let i = 0; i < boardCat2.length; i++) {
    await ensureChild("House Wiring Material > Board", boardCat2[i], 2, i + 1);
  }

  // Scew,kanti_Others Cat 2
  const screwCat2 = ["Screw", "Gujja", "Clamp", "cable tie", "Casing bit", "Kanti"];
  for (let i = 0; i < screwCat2.length; i++) {
    await ensureChild("House Wiring Material > Scew,kanti_Others", screwCat2[i], 2, i + 1);
  }

  // MCB,RCB Cat 2 & 3
  await ensureChild("House Wiring Material > MCB,RCB", "MCB", 2, 1);
  await ensureChild("House Wiring Material > MCB,RCB", "RCCB", 2, 2);

  const mcbCat3 = ["Single pole", "Double Pole", "Three Pole", "Four Pole"];
  const mcbRatings = ["6A", "10A", "16A", "20A", "25A", "32A", "40A", "63A"];

  for (let i = 0; i < mcbCat3.length; i++) {
    const leafId = await ensureChild("House Wiring Material > MCB,RCB > MCB", mcbCat3[i], 3, i + 1);

    let spec = await prisma.specificationDefinition.findFirst({
      where: { categoryNodeId: leafId, name: "Rating" },
    });
    if (!spec) {
      spec = await prisma.specificationDefinition.create({
        data: {
          categoryNodeId: leafId,
          name: "Rating",
          label: "MCB Rating",
          dataType: "SELECT",
          required: false,
          sortOrder: 1,
        },
      });
    }

    for (let rIdx = 0; rIdx < mcbRatings.length; rIdx++) {
      const val = mcbRatings[rIdx];
      const opt = await prisma.specificationOption.findFirst({
        where: { specificationDefinitionId: spec.id, value: val },
      });
      if (!opt) {
        await prisma.specificationOption.create({
          data: {
            specificationDefinitionId: spec.id,
            value: val,
            sortOrder: rIdx + 1,
          },
        });
      }
    }
  }

  // Fans Cat 2
  const fansCat2 = ["Ceiling Fan", "Wall Fan", "Exhaust Fan", "Pedestal Fan", "Other Fan"];
  for (let i = 0; i < fansCat2.length; i++) {
    await ensureChild("House Wiring Material > Fans", fansCat2[i], 2, i + 1);
  }

  // -------------------------------------------------------------
  // CONTACTOR, FUSES, PANEL AND ACCESSORIES (LOGICAL ELECTRICAL HIERARCHY)
  // -------------------------------------------------------------
  const cfNodeId = nodeMap.get("Contactor,fuses, Panel and Accessories");
  if (cfNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: cfNodeId },
    });
  }

  const cfCat1 = [
    "Contactor", "Fuse", "Float Switch", "PB& NO_NC_SWITCH", "Indication Lamp",
    "PG GLAND", "Timer", "3 phase Starter", "Single Phase Starter", "SPD",
    "Variable Resistor", "OTHERS ACC", "Bakelite Connector", "Hooter,siren_etc",
    "Voltage Stabilizer"
  ];

  for (let i = 0; i < cfCat1.length; i++) {
    await ensureChild("Contactor,fuses, Panel and Accessories", cfCat1[i], 1, i + 1);
  }

  // Contactor Cat 2: LT, AC, DC, Addon Block
  const contactorSub = ["LT", "AC", "DC", "Addon Block"];
  for (let i = 0; i < contactorSub.length; i++) {
    await ensureChild("Contactor,fuses, Panel and Accessories > Contactor", contactorSub[i], 2, i + 1);
  }

  // Fuse Cat 2: HRC fuse, Glass fuse, Fuses, Others Fuses
  const fuseSub = ["HRC fuse", "Glass fuse", "Fuses", "Others Fuses"];
  for (let i = 0; i < fuseSub.length; i++) {
    await ensureChild("Contactor,fuses, Panel and Accessories > Fuse", fuseSub[i], 2, i + 1);
  }

  // -------------------------------------------------------------
  // MOTOR AND PUMP (OPTIMAL LOGICAL ELECTRICAL HIERARCHY)
  // Level 0: Motor and Pump
  // Level 1: Pumps & Motors, Starter & Control Accessories
  // Level 2: Submersible pump, Centrifugal pump, Jet Pump, Other Pump & Motor (under Pumps & Motors)
  //          Push Button (under Starter & Control Accessories)
  // Level 3: Single Phase, 3 Phase (under Pumps & Motors)
  //          NO, NC, NO_NC_SWITCH (under Push Button)
  // -------------------------------------------------------------
  const mpNodeId = nodeMap.get("Motor and Pump");
  if (mpNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: mpNodeId },
    });
  }

  // Branch 1: Pumps & Motors (Equipment)
  await ensureChild("Motor and Pump", "Pumps & Motors", 1, 1);
  const pmEquipmentList = ["Submersible pump", "Centrifugal pump", "Jet Pump", "Other Pump & Motor"];
  const pmPhases = ["Single Phase", "3 Phase"];

  for (let i = 0; i < pmEquipmentList.length; i++) {
    const equip = pmEquipmentList[i];
    await ensureChild("Motor and Pump > Pumps & Motors", equip, 2, i + 1);
    for (let p = 0; p < pmPhases.length; p++) {
      await ensureChild(`Motor and Pump > Pumps & Motors > ${equip}`, pmPhases[p], 3, p + 1);
    }
  }

  // Branch 2: Starter & Control Accessories (Controls)
  await ensureChild("Motor and Pump", "Starter & Control Accessories", 1, 2);
  await ensureChild("Motor and Pump > Starter & Control Accessories", "Push Button", 2, 1);
  const pbTypes = ["NO", "NC", "NO_NC_SWITCH"];
  for (let b = 0; b < pbTypes.length; b++) {
    await ensureChild("Motor and Pump > Starter & Control Accessories > Push Button", pbTypes[b], 3, b + 1);
  }

  // -------------------------------------------------------------
  // EARTHING MATERIAL
  // -------------------------------------------------------------
  await ensureChild("Earthing Material", "Earthing Clamp", 1, 1);

  // -------------------------------------------------------------
  // PANEL AND JB
  // -------------------------------------------------------------
  const pjCat1 = [
    "Panel and JB", "LT distribution Board", "Bus bar",
    "LT distribution Board with Change Over Switch", "LT Feeder Panel"
  ];
  for (let i = 0; i < pjCat1.length; i++) {
    await ensureChild("Panel and JB", pjCat1[i], 1, i + 1);
  }

  await ensureChild("Panel and JB > Panel and JB", "1 phase", 2, 1);
  await ensureChild("Panel and JB > LT distribution Board", "3 Phase meter", 2, 1);

  // -------------------------------------------------------------
  // CHARGER_ACCESORIES
  // -------------------------------------------------------------
  const chCat1 = [
    "Capacitor", "Control Card", "Resistor/Bleeder", "Diode", "SCR",
    "Tick Fuse Indicator", "Fuse", "Transformer", "Choke"
  ];
  for (let i = 0; i < chCat1.length; i++) {
    await ensureChild("Charger_Accesories", chCat1[i], 1, i + 1);
  }

  // -------------------------------------------------------------
  // POWER CABLE ACC (UPDATED HIERARCHY AS PER IMAGE)
  // Level 0: Power Cable Acc
  // Level 1: Gland, Lug, Sleeve, Lug/Liner for Straight joint, Straight Joint Kit, Kaccha Tape, Other LT Power Cable Acc, PRC connector, HT  Jointing Kit
  // Level 2 under Sleeve: Sizes
  // -------------------------------------------------------------
  const pcNodeId = nodeMap.get("Power Cable Acc");
  if (pcNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: pcNodeId },
    });
  }

  const pcCat1List = [
    "Gland",
    "Lug",
    "Sleeve",
    "Lug/Liner for Straight joint",
    "Straight Joint Kit",
    "Kaccha Tape",
    "Other LT Power Cable Acc",
    "PRC connector",
    "HT  Jointing Kit",
  ];

  for (let i = 0; i < pcCat1List.length; i++) {
    const item = pcCat1List[i];
    await ensureChild("Power Cable Acc", item, 1, i + 1);
    await ensureChild(`Power Cable Acc > ${item}`, "Sizes", 2, 1);
  }

  // -------------------------------------------------------------
  // REGULAR CONSUMABLE
  // -------------------------------------------------------------
  const rcCat1 = ["Distilled Water", "Petrol", "Painting Material", "Stationery"];
  for (let i = 0; i < rcCat1.length; i++) {
    await ensureChild("Regular Consumable", rcCat1[i], 1, i + 1);
  }

  // -------------------------------------------------------------
  // SWITCHGEAR ACCESSORIES (UPDATED HIERARCHY AS PER IMAGE)
  // Level 0: Switchgear Accessories
  // Level 1: "33 Kv Swithgear Acc", "11 Kv Swithgear Acc", "415  Kv Swithgear Acc"
  // Level 2 under each: "CT", "PT", "RELAY", "CLOSING COIL", "TRIPPING COIL", "Other ..."
  // -------------------------------------------------------------
  const sgNodeId = nodeMap.get("Switchgear Accessories");
  if (sgNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: sgNodeId },
    });
  }

  const commonSgCat2 = ["CT", "PT", "RELAY", "CLOSING COIL", "TRIPPING COIL"];

  // 1. 33 Kv Swithgear Acc
  await ensureChild("Switchgear Accessories", "33 Kv Swithgear Acc", 1, 1);
  for (let j = 0; j < commonSgCat2.length; j++) {
    await ensureChild("Switchgear Accessories > 33 Kv Swithgear Acc", commonSgCat2[j], 2, j + 1);
  }
  await ensureChild("Switchgear Accessories > 33 Kv Swithgear Acc", "Other 33 Kv Swithgear Acc", 2, commonSgCat2.length + 1);

  // 2. 11 Kv Swithgear Acc
  await ensureChild("Switchgear Accessories", "11 Kv Swithgear Acc", 1, 2);
  for (let j = 0; j < commonSgCat2.length; j++) {
    await ensureChild("Switchgear Accessories > 11 Kv Swithgear Acc", commonSgCat2[j], 2, j + 1);
  }
  await ensureChild("Switchgear Accessories > 11 Kv Swithgear Acc", "Other 11 Kv Swithgear Acc", 2, commonSgCat2.length + 1);

  // 3. 415  Kv Swithgear Acc
  await ensureChild("Switchgear Accessories", "415  Kv Swithgear Acc", 1, 3);
  for (let j = 0; j < commonSgCat2.length; j++) {
    await ensureChild("Switchgear Accessories > 415  Kv Swithgear Acc", commonSgCat2[j], 2, j + 1);
  }
  await ensureChild("Switchgear Accessories > 415  Kv Swithgear Acc", "Other 415 Kv Swithgear Acc", 2, commonSgCat2.length + 1);

  // -------------------------------------------------------------
  // ENERGY METER (UPDATED HIERARCHY AS PER IMAGE)
  // Level 0: Energy Meter
  // Level 1: "LT  energy Meter", "HT Energy Meter"
  // Level 2 under "LT  energy Meter": "Direct", "with LTCT"
  // Level 2 under "HT Energy Meter": "Apex", "Premier", "Other"
  // -------------------------------------------------------------
  const energyMeterNodeId = nodeMap.get("Energy Meter");
  if (energyMeterNodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: energyMeterNodeId },
    });
  }

  await ensureChild("Energy Meter", "LT  energy Meter", 1, 1);
  await ensureChild("Energy Meter > LT  energy Meter", "Direct", 2, 1);
  await ensureChild("Energy Meter > LT  energy Meter", "with LTCT", 2, 2);

  // -------------------------------------------------------------
  // 220 KV ACCSORIES
  // Level 0: 220 kv Accsories
  // Level 1: Substation Accessories, Line Accessories, Insulator & Hardware, Bus Bar & Conductor Accessories, Protection & Control Accessories, Other 220 KV Accessories
  // Level 2 under each: Accessories Name
  // -------------------------------------------------------------
  const kv220NodeId = nodeMap.get("220 kv Accsories");
  if (kv220NodeId) {
    await prisma.categoryNode.deleteMany({
      where: { parentId: kv220NodeId },
    });
  }

  const kv220Cat1List = [
    "Substation Accessories",
    "Line Accessories",
    "Insulator & Hardware",
    "Bus Bar & Conductor Accessories",
    "Protection & Control Accessories",
    "Other 220 KV Accessories",
  ];

  for (let i = 0; i < kv220Cat1List.length; i++) {
    const item = kv220Cat1List[i];
    await ensureChild("220 kv Accsories", item, 1, i + 1);
    await ensureChild(`220 kv Accsories > ${item}`, "Accessories Name", 2, 1);
  }

  console.log("Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
