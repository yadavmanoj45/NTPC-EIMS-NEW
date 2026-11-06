import { prisma } from "@/lib/db/prisma";
import { sortAlphabetically } from "@/lib/utils/sortUtils";

export interface ClassificationPathPayload {
  category: string;
  category1?: string | null;
  category2?: string | null;
  category3?: string | null;
  category4?: string | null;
  category5?: string | null;
  categoryNodeId?: string | null;
}

export interface SpecificationDefinitionWithOptions {
  id: string;
  categoryNodeId: string;
  name: string;
  label: string;
  dataType: string;
  required: boolean;
  options: { id: string; value: string }[];
}

export async function getTopCategories() {
  const categories = await prisma.categoryNode.findMany({
    where: { level: 0, isActive: true },
  });
  return sortAlphabetically(categories, (c) => c.name);
}

export async function getChildrenOfNode(parentId: string) {
  const children = await prisma.categoryNode.findMany({
    where: { parentId, isActive: true },
  });
  return sortAlphabetically(children, (c) => c.name);
}

export async function getCategoryTree() {
  const nodes = await prisma.categoryNode.findMany({
    where: { isActive: true },
    include: {
      specifications: {
        where: { isActive: true },
        include: {
          options: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  return sortAlphabetically(nodes, (n) => n.name);
}

export async function getLeafNodeSpecifications(nodeId: string): Promise<SpecificationDefinitionWithOptions[]> {
  const specs = await prisma.specificationDefinition.findMany({
    where: { categoryNodeId: nodeId, isActive: true },
    include: {
      options: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { sortOrder: "asc" },
  });

  return specs.map((s) => ({
    id: s.id,
    categoryNodeId: s.categoryNodeId,
    name: s.name,
    label: s.label,
    dataType: s.dataType,
    required: s.required,
    options: s.options.map((o) => ({ id: o.id, value: o.value })),
  }));
}

export async function validateClassificationPath(path: ClassificationPathPayload): Promise<{
  isValid: boolean;
  leafNodeId: string | null;
  errorMessage?: string;
}> {
  if (!path.category) {
    return { isValid: false, leafNodeId: null, errorMessage: "Category is required." };
  }

  // Level 0
  const topCat = await prisma.categoryNode.findFirst({
    where: {
      level: 0,
      isActive: true,
      OR: [
        { name: path.category },
        { name: { equals: path.category, mode: "insensitive" } },
      ],
    },
  });
  if (!topCat) {
    return { isValid: false, leafNodeId: null, errorMessage: `Top category '${path.category}' does not exist or is inactive.` };
  }

  let currentParentId = topCat.id;

  // Level 1
  if (path.category1) {
    const cat1Trimmed = path.category1.trim();
    const cat1Node = await prisma.categoryNode.findFirst({
      where: {
        parentId: currentParentId,
        level: 1,
        isActive: true,
        OR: [
          { name: cat1Trimmed },
          { name: { equals: cat1Trimmed, mode: "insensitive" } },
          ...(cat1Trimmed.toLowerCase() === "junction boxes" ? [{ name: "Junction Box" }] : []),
          ...(cat1Trimmed.toLowerCase() === "junction box" ? [{ name: "Junction Boxes" }] : []),
        ],
      },
    });
    if (!cat1Node) {
      return { isValid: false, leafNodeId: null, errorMessage: `Category 1 '${path.category1}' is not a valid child of '${path.category}'.` };
    }
    currentParentId = cat1Node.id;
  } else {
    if (path.categoryNodeId && path.categoryNodeId !== currentParentId) {
      return { isValid: false, leafNodeId: null, errorMessage: "Provided category ID does not match classification path." };
    }
    return { isValid: true, leafNodeId: currentParentId };
  }

  // Level 2
  if (path.category2) {
    const cat2Trimmed = path.category2.trim();
    const cat2Node = await prisma.categoryNode.findFirst({
      where: {
        parentId: currentParentId,
        level: 2,
        isActive: true,
        OR: [
          { name: cat2Trimmed },
          { name: { equals: cat2Trimmed, mode: "insensitive" } },
        ],
      },
    });
    if (!cat2Node) {
      return { isValid: false, leafNodeId: null, errorMessage: `Category 2 '${path.category2}' is not a valid child of '${path.category1}'.` };
    }
    currentParentId = cat2Node.id;
  } else {
    if (path.categoryNodeId && path.categoryNodeId !== currentParentId) {
      return { isValid: false, leafNodeId: null, errorMessage: "Provided category ID does not match classification path." };
    }
    return { isValid: true, leafNodeId: currentParentId };
  }

  // Level 3
  if (path.category3) {
    const cat3Trimmed = path.category3.trim();
    const cat3Node = await prisma.categoryNode.findFirst({
      where: {
        parentId: currentParentId,
        level: 3,
        isActive: true,
        OR: [
          { name: cat3Trimmed },
          { name: { equals: cat3Trimmed, mode: "insensitive" } },
        ],
      },
    });
    if (!cat3Node) {
      return { isValid: false, leafNodeId: null, errorMessage: `Category 3 '${path.category3}' is not a valid child of '${path.category2}'.` };
    }
    currentParentId = cat3Node.id;
  } else {
    if (path.categoryNodeId && path.categoryNodeId !== currentParentId) {
      return { isValid: false, leafNodeId: null, errorMessage: "Provided category ID does not match classification path." };
    }
    return { isValid: true, leafNodeId: currentParentId };
  }

  // Level 4
  if (path.category4) {
    const cat4Trimmed = path.category4.trim();
    const cat4Node = await prisma.categoryNode.findFirst({
      where: {
        parentId: currentParentId,
        level: 4,
        isActive: true,
        OR: [
          { name: cat4Trimmed },
          { name: { equals: cat4Trimmed, mode: "insensitive" } },
        ],
      },
    });
    if (!cat4Node) {
      return { isValid: false, leafNodeId: null, errorMessage: `Category 4 '${path.category4}' is not a valid child of '${path.category3}'.` };
    }
    currentParentId = cat4Node.id;
  } else {
    if (path.categoryNodeId && path.categoryNodeId !== currentParentId) {
      return { isValid: false, leafNodeId: null, errorMessage: "Provided category ID does not match classification path." };
    }
    return { isValid: true, leafNodeId: currentParentId };
  }

  // Level 5
  if (path.category5) {
    const cat5Trimmed = path.category5.trim();
    const cat5Node = await prisma.categoryNode.findFirst({
      where: {
        parentId: currentParentId,
        level: 5,
        isActive: true,
        OR: [
          { name: cat5Trimmed },
          { name: { equals: cat5Trimmed, mode: "insensitive" } },
        ],
      },
    });
    if (!cat5Node) {
      return { isValid: false, leafNodeId: null, errorMessage: `Category 5 '${path.category5}' is not a valid child of '${path.category4}'.` };
    }
    currentParentId = cat5Node.id;
  }

  if (path.categoryNodeId && path.categoryNodeId !== currentParentId) {
    return { isValid: false, leafNodeId: null, errorMessage: "Provided category ID does not match classification path." };
  }

  return { isValid: true, leafNodeId: currentParentId };
}
