import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { getInventoryItemByCode, updateInventoryItem, deleteInventoryItem } from "@/lib/services/inventoryService";

export async function GET(request: Request, { params }: { params: { itemCode: string } }) {
  try {
    const item = await getInventoryItemByCode(params.itemCode);
    if (!item) {
      return NextResponse.json({ success: false, error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: item });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch item" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: { itemCode: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "inventory", "edit")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to update inventory items" }, { status: 403 });
    }

    const body = await request.json();
    const updated = await updateInventoryItem(params.itemCode, body, {
      name: session.name,
      role: session.role,
      userId: session.userId,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to update item" }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: { params: { itemCode: string } }) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    // Only ADMIN can permanently delete items
    if (!hasPermission(session.role, "inventory", "delete")) {
      return NextResponse.json({ success: false, error: "Forbidden: Only ADMIN users can permanently delete inventory items" }, { status: 403 });
    }

    // Require confirmation code in body for two-step verification
    const body = await request.json();
    if (!body.confirmationCode || body.confirmationCode !== params.itemCode) {
      return NextResponse.json({ success: false, error: "Confirmation code does not match. Deletion aborted." }, { status: 400 });
    }

    const deleted = await deleteInventoryItem(params.itemCode, {
      name: session.name,
      role: session.role,
      userId: session.userId,
    });

    return NextResponse.json({ success: true, message: `Item '${params.itemCode}' has been permanently deleted.`, data: deleted });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to delete item" }, { status: 400 });
  }
}
