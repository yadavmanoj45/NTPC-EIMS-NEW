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

    if (!hasPermission(session.role, "transfers", "view")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions" }, { status: 403 });
    }

    const transfer = await prisma.transfer.findUnique({
      where: { id: params.id },
      include: {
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

    if (!transfer) {
      return NextResponse.json({ success: false, error: "Transfer request not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: transfer });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch transfer detail" }, { status: 500 });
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

    if (!hasPermission(session.role, "transfers", "approve")) {
      return NextResponse.json({ success: false, error: "Forbidden: Insufficient permissions to approve/reject transfers" }, { status: 403 });
    }

    const body = await request.json();
    const { action, rejectionReason } = body; // action: "APPROVE" | "REJECT"

    if (!action || !["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid action. Must be 'APPROVE' or 'REJECT'." }, { status: 400 });
    }

    const targetTransfer = await prisma.transfer.findUnique({
      where: { id: params.id },
      include: { items: true },
    });

    if (!targetTransfer) {
      return NextResponse.json({ success: false, error: "Transfer request not found" }, { status: 404 });
    }

    // State Machine Check
    if (targetTransfer.status !== "PENDING") {
      return NextResponse.json({
        success: false,
        error: `Cannot ${action.toLowerCase()} transfer. Current status is '${targetTransfer.status}'. Only PENDING transfers can be reviewed.`,
      }, { status: 400 });
    }

    // Requester ≠ Approver Rule (unless Admin)
    if (targetTransfer.requestedBy === session.name && session.role !== "ADMIN") {
      return NextResponse.json({
        success: false,
        error: "Forbidden: Requester cannot self-approve their own material transfer.",
      }, { status: 403 });
    }

    if (action === "REJECT") {
      if (!rejectionReason || !rejectionReason.trim()) {
        return NextResponse.json({ success: false, error: "Rejection reason is mandatory when rejecting a transfer." }, { status: 400 });
      }

      const rejected = await prisma.$transaction(async (tx) => {
        const updated = await tx.transfer.update({
          where: { id: targetTransfer.id },
          data: {
            status: "REJECTED",
            remarks: `REJECTED: ${rejectionReason.trim()}`,
            approvedBy: session.name,
            approvedAt: new Date(),
          },
        });

        await tx.notification.create({
          data: {
            title: `Transfer Rejected: ${targetTransfer.transferNumber}`,
            message: `Transfer ${targetTransfer.transferNumber} was rejected by ${session.name}. Reason: ${rejectionReason.trim()}`,
            type: "STOCK_EVENT",
            entity: "Transfer",
            entityId: targetTransfer.id,
          },
        });

        return updated;
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "TRANSFER_REJECTED",
        entity: "Transfer",
        entityId: targetTransfer.id,
        newValue: { transferNumber: targetTransfer.transferNumber, rejectionReason: rejectionReason.trim() },
      });

      return NextResponse.json({ success: true, data: rejected });
    }

    // APPROVE
    const approved = await prisma.$transaction(async (tx) => {
      const updated = await tx.transfer.update({
        where: { id: targetTransfer.id },
        data: {
          status: "APPROVED",
          approvedBy: session.name,
          approvedAt: new Date(),
        },
        include: { items: { include: { item: true } } },
      });

      await tx.notification.create({
        data: {
          title: `Transfer Approved: ${targetTransfer.transferNumber}`,
          message: `Transfer ${targetTransfer.transferNumber} from ${targetTransfer.sourceLocation} to ${targetTransfer.destinationLocation} approved by ${session.name}. Ready for dispatch.`,
          type: "STOCK_EVENT",
          entity: "Transfer",
          entityId: targetTransfer.id,
        },
      });

      return updated;
    });

    await logAudit({
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "TRANSFER_APPROVED",
      entity: "Transfer",
      entityId: targetTransfer.id,
      newValue: { transferNumber: targetTransfer.transferNumber, approvedBy: session.name },
    });

    return NextResponse.json({ success: true, data: approved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to process transfer approval" }, { status: 500 });
  }
}
