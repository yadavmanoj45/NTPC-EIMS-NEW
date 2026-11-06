import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit/auditLogger";

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { type, name, parentId, level, specName, label, dataType, required, nodeId, specDefId, optionValue } = body;

    // Type 1: Create Category Node
    if (type === "CREATE_NODE") {
      if (!name || !name.trim()) {
        return NextResponse.json({ success: false, error: "Category name is required" }, { status: 400 });
      }

      const cleanName = name.trim();
      const targetParentId = parentId || null;
      let targetLevel = Number(level) || 0;

      // Validate parent existence and level consistency
      if (targetParentId) {
        const parentNode = await prisma.categoryNode.findUnique({ where: { id: targetParentId } });
        if (!parentNode) {
          return NextResponse.json({ success: false, error: "Specified parent category does not exist" }, { status: 400 });
        }
        targetLevel = parentNode.level + 1;
      } else {
        targetLevel = 0;
      }

      // Prevent duplicate names under the same parent
      const existingDuplicate = await prisma.categoryNode.findFirst({
        where: {
          parentId: targetParentId,
          level: targetLevel,
          name: { equals: cleanName, mode: "insensitive" },
        },
      });

      if (existingDuplicate) {
        return NextResponse.json(
          {
            success: false,
            error: `Category '${cleanName}' already exists under this parent level`,
          },
          { status: 400 }
        );
      }

      const newNode = await prisma.categoryNode.create({
        data: {
          name: cleanName,
          parentId: targetParentId,
          level: targetLevel,
          isActive: true,
        },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "CREATE_CATEGORY_NODE",
        entity: "CategoryNode",
        entityId: newNode.id,
        newValue: newNode,
      });

      return NextResponse.json({ success: true, data: newNode });
    }

    // Type 2: Toggle or Update Node Status / Info
    if (type === "TOGGLE_NODE" || type === "UPDATE_NODE") {
      const node = await prisma.categoryNode.findUnique({ where: { id: nodeId } });
      if (!node) return NextResponse.json({ success: false, error: "Node not found" }, { status: 404 });

      const newName = name !== undefined ? name.trim() : node.name;

      if (name !== undefined && newName.toLowerCase() !== node.name.toLowerCase()) {
        // Check for duplicate under same parent
        const duplicate = await prisma.categoryNode.findFirst({
          where: {
            parentId: node.parentId,
            level: node.level,
            id: { not: node.id },
            name: { equals: newName, mode: "insensitive" },
          },
        });

        if (duplicate) {
          return NextResponse.json(
            { success: false, error: `Another category named '${newName}' already exists under this parent` },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const up = await tx.categoryNode.update({
          where: { id: nodeId },
          data: {
            name: newName,
            isActive: body.isActive !== undefined ? Boolean(body.isActive) : !node.isActive,
          },
        });

        // If renamed, safely update existing inventory records matching old name at this level
        if (name !== undefined && newName !== node.name) {
          const oldName = node.name;
          if (node.level === 0) {
            await tx.inventoryItem.updateMany({ where: { category: oldName }, data: { category: newName } });
          } else if (node.level === 1) {
            await tx.inventoryItem.updateMany({ where: { category1: oldName }, data: { category1: newName } });
          } else if (node.level === 2) {
            await tx.inventoryItem.updateMany({ where: { category2: oldName }, data: { category2: newName } });
          }
        }

        return up;
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "UPDATE_CATEGORY_NODE",
        entity: "CategoryNode",
        entityId: updated.id,
        oldValue: node,
        newValue: updated,
      });

      return NextResponse.json({ success: true, data: updated });
    }

    // Type 2.5: Safe Delete Category Node
    if (type === "DELETE_NODE") {
      if (!nodeId) return NextResponse.json({ success: false, error: "nodeId is required" }, { status: 400 });

      const node = await prisma.categoryNode.findUnique({ where: { id: nodeId } });
      if (!node) return NextResponse.json({ success: false, error: "Category node not found" }, { status: 404 });

      // Recursively gather node name + all descendant node names
      const allNodes = await prisma.categoryNode.findMany();
      const getNodeAndDescendantNames = (startId: string): string[] => {
        const result: string[] = [];
        const stack = [startId];
        while (stack.length > 0) {
          const currentId = stack.pop()!;
          const current = allNodes.find((n) => n.id === currentId);
          if (current) {
            result.push(current.name);
            const children = allNodes.filter((n) => n.parentId === currentId);
            for (const child of children) {
              stack.push(child.id);
            }
          }
        }
        return result;
      };

      const targetNames = getNodeAndDescendantNames(nodeId);

      // Check if any inventory item references any of these category names
      const usedItem = await prisma.inventoryItem.findFirst({
        where: {
          OR: [
            { category: { in: targetNames } },
            { category1: { in: targetNames } },
            { category2: { in: targetNames } },
            { category3: { in: targetNames } },
            { category4: { in: targetNames } },
            { category5: { in: targetNames } },
          ],
        },
      });

      if (usedItem) {
        return NextResponse.json(
          {
            success: false,
            inUse: true,
            error: "This category is currently used by inventory records. Please archive or deactivate it instead.",
          },
          { status: 400 }
        );
      }

      // Safe to delete
      await prisma.categoryNode.delete({ where: { id: nodeId } });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "DELETE_CATEGORY_NODE",
        entity: "CategoryNode",
        entityId: nodeId,
        oldValue: node,
      });

      return NextResponse.json({ success: true, message: `Category '${node.name}' deleted successfully.` });
    }

    // Type 3: Create Specification Definition
    if (type === "CREATE_SPEC_DEF") {
      if (!nodeId || !specName) {
        return NextResponse.json({ success: false, error: "nodeId and specName are required" }, { status: 400 });
      }

      const specDef = await prisma.specificationDefinition.create({
        data: {
          categoryNodeId: nodeId,
          name: specName.trim(),
          label: label ? label.trim() : specName.trim(),
          dataType: dataType || "SELECT",
          required: Boolean(required),
          isActive: true,
        },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "CREATE_SPEC_DEF",
        entity: "SpecificationDefinition",
        entityId: specDef.id,
        newValue: specDef,
      });

      return NextResponse.json({ success: true, data: specDef });
    }

    // Type 4: Add Specification Option
    if (type === "CREATE_SPEC_OPTION") {
      if (!specDefId || !optionValue) {
        return NextResponse.json({ success: false, error: "specDefId and optionValue are required" }, { status: 400 });
      }

      const option = await prisma.specificationOption.create({
        data: {
          specificationDefinitionId: specDefId,
          value: optionValue.trim(),
          isActive: true,
        },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "CREATE_SPEC_OPTION",
        entity: "SpecificationOption",
        entityId: option.id,
        newValue: option,
      });

      return NextResponse.json({ success: true, data: option });
    }

    return NextResponse.json({ success: false, error: "Invalid action type" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Operation failed" }, { status: 500 });
  }
}
