import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/audit/auditLogger";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "requests", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions" }, { status: 403 });
    }

    const materialRequest = await prisma.materialRequest.findUnique({
      where: { id: params.id },
      include: {
        requester: {
          select: { id: true, name: true, employeeId: true, department: true, email: true },
        },
        items: {
          include: {
            item: {
              select: { id: true, itemCode: true, itemName: true, unit: true, quantity: true, location: true, status: true },
            },
          },
        },
        transactions: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!materialRequest) {
      return NextResponse.json({ success: false, error: "Material request not found" }, { status: 404 });
    }

    // Scoping check for non-approvers
    const isApproverOrAdmin = session.role === "ADMIN" || session.role === "STORE_MANAGER";
    if (!isApproverOrAdmin && materialRequest.requesterId !== session.userId) {
      return NextResponse.json({ success: false, error: "Forbidden: Cannot access another user's request" }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: materialRequest });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch request detail" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.role, "requests", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: STORE_OPERATOR and VIEWER roles cannot approve or reject material requests" }, { status: 403 });
    }

    const body = await request.json();
    const { action, rejectionReason, approvedItems } = body; // action: "APPROVE" | "REJECT"

    if (!action || !["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid action. Must be 'APPROVE' or 'REJECT'." }, { status: 400 });
    }

    const targetRequest = await prisma.materialRequest.findUnique({
      where: { id: params.id },
      include: { items: true },
    });

    if (!targetRequest) {
      return NextResponse.json({ success: false, error: "Material request not found" }, { status: 404 });
    }

    // 1. Enforce Valid State Machine Transition
    if (targetRequest.status !== "PENDING" && targetRequest.status !== "SUBMITTED") {
      return NextResponse.json({
        success: false,
        error: `Cannot ${action.toLowerCase()} request. Current status is '${targetRequest.status}'. Only PENDING/SUBMITTED requests can be processed.`,
      }, { status: 400 });
    }

    // 2. Strict Self-Approval Prevention Rule (Requester ≠ Approver)
    if (targetRequest.requesterId === session.userId && session.role !== "ADMIN") {
      return NextResponse.json({
        success: false,
        error: "Forbidden: Self-approval is strictly prohibited. An independent Store Manager or Admin must review this request.",
      }, { status: 403 });
    }

    if (action === "REJECT") {
      if (!rejectionReason || !rejectionReason.trim()) {
        return NextResponse.json({ success: false, error: "Rejection reason is mandatory when rejecting a material request." }, { status: 400 });
      }

      const rejected = await prisma.$transaction(async (tx) => {
        const updated = await tx.materialRequest.update({
          where: { id: targetRequest.id },
          data: {
            status: "REJECTED",
            rejectionReason: rejectionReason.trim(),
            approvedBy: session.name,
            approvedAt: new Date(),
          },
        });

        await tx.notification.create({
          data: {
            userId: targetRequest.requesterId,
            title: `Material Request Rejected: ${targetRequest.requestNumber}`,
            message: `Your material request ${targetRequest.requestNumber} was rejected by ${session.name}. Reason: ${rejectionReason.trim()}`,
            type: "STOCK_EVENT",
            entity: "MaterialRequest",
            entityId: targetRequest.id,
          },
        });

        return updated;
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "REQUEST_REJECTED",
        entity: "MaterialRequest",
        entityId: targetRequest.id,
        newValue: { requestNumber: targetRequest.requestNumber, rejectionReason: rejectionReason.trim() },
      });

      return NextResponse.json({ success: true, data: rejected });
    }

    // APPROVE WORKFLOW
    const approved = await prisma.$transaction(async (tx) => {
      // Process approved quantities per item if provided
      if (Array.isArray(approvedItems)) {
        for (const appItem of approvedItems) {
          const qty = Number(appItem.approvedQty);
          const targetLine = targetRequest.items.find((i) => i.id === appItem.id);
          if (targetLine && !isNaN(qty) && isFinite(qty) && qty >= 0) {
            // Cap approvedQty between 0 and requestedQty
            const validApprovedQty = Math.min(qty, targetLine.requestedQty);
            await tx.materialRequestItem.update({
              where: { id: appItem.id },
              data: { approvedQty: validApprovedQty },
            });
          }
        }
      } else {
        // Default approvedQty = requestedQty for all items if not specified
        for (const item of targetRequest.items) {
          await tx.materialRequestItem.update({
            where: { id: item.id },
            data: { approvedQty: item.requestedQty },
          });
        }
      }

      const updated = await tx.materialRequest.update({
        where: { id: targetRequest.id },
        data: {
          status: "APPROVED",
          approvedBy: session.name,
          approvedAt: new Date(),
        },
        include: { items: { include: { item: true } } },
      });

      await tx.notification.create({
        data: {
          userId: targetRequest.requesterId,
          title: `Material Request Approved: ${targetRequest.requestNumber}`,
          message: `Your material request ${targetRequest.requestNumber} has been approved by ${session.name}. Ready for material issue.`,
          type: "STOCK_EVENT",
          entity: "MaterialRequest",
          entityId: targetRequest.id,
        },
      });

      return updated;
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "REQUEST_APPROVED",
      entity: "MaterialRequest",
      entityId: targetRequest.id,
      newValue: { requestNumber: targetRequest.requestNumber, approvedBy: session.name },
    });

    return NextResponse.json({ success: true, data: approved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to process request approval" }, { status: 500 });
  }
}
