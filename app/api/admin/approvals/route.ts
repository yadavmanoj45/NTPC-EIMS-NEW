import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit/auditLogger";
import { Role } from "@prisma/client";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const pending = await prisma.pendingRegistration.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: pending });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to fetch approvals" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const { id, action, role, rejectionReason } = await request.json();

    if (!id || !action || (action !== "APPROVE" && action !== "REJECT")) {
      return NextResponse.json({ success: false, error: "Invalid parameters" }, { status: 400 });
    }

    const pending = await prisma.pendingRegistration.findUnique({ where: { id } });
    if (!pending) {
      return NextResponse.json({ success: false, error: "Registration request not found" }, { status: 404 });
    }

    if (action === "APPROVE") {
      const assignedRole = (role as Role) || Role.VIEWER;

      const user = await prisma.$transaction(async (tx) => {
        const u = await tx.user.create({
          data: {
            employeeId: pending.employeeId,
            name: pending.name,
            email: pending.email,
            passwordHash: pending.passwordHash,
            department: pending.department,
            role: assignedRole,
            isActive: true,
          },
        });

        await tx.pendingRegistration.update({
          where: { id: pending.id },
          data: { status: "APPROVED" },
        });

        return u;
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "APPROVE_USER",
        entity: "User",
        entityId: user.id,
        newValue: { email: user.email, role: user.role },
      });

      return NextResponse.json({ success: true, message: `Approved ${user.name} as ${user.role}` });
    } else {
      await prisma.pendingRegistration.update({
        where: { id: pending.id },
        data: {
          status: "REJECTED",
          rejectionReason: rejectionReason || "Rejected by Administrator",
        },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "REJECT_USER",
        entity: "PendingRegistration",
        entityId: pending.id,
        newValue: { email: pending.email, reason: rejectionReason },
      });

      return NextResponse.json({ success: true, message: `Rejected registration for ${pending.name}` });
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Action failed" }, { status: 500 });
  }
}
