import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit/auditLogger";
import bcrypt from "bcryptjs";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        department: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ success: true, data: users });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch users" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { userId, action, role, newPassword, isActive } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: "userId is required" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    if (action === "TOGGLE_ACTIVE") {
      const willDeactivate = isActive !== undefined ? !Boolean(isActive) : user.isActive;
      if (user.role === "ADMIN" && willDeactivate) {
        const activeAdminsCount = await prisma.user.count({ where: { role: "ADMIN", isActive: true } });
        if (activeAdminsCount <= 1) {
          return NextResponse.json(
            { success: false, error: "Action blocked: Cannot deactivate the final active System Administrator." },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { isActive: isActive !== undefined ? Boolean(isActive) : !user.isActive },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "TOGGLE_USER_ACTIVE",
        entity: "User",
        entityId: user.id,
        oldValue: { isActive: user.isActive },
        newValue: { isActive: updated.isActive },
      });

      return NextResponse.json({ success: true, data: updated, message: `User status changed to ${updated.isActive ? "ACTIVE" : "INACTIVE"}` });
    }

    if (action === "CHANGE_ROLE") {
      if (!role) return NextResponse.json({ success: false, error: "role is required" }, { status: 400 });

      if (user.role === "ADMIN" && role !== "ADMIN") {
        const activeAdminsCount = await prisma.user.count({ where: { role: "ADMIN", isActive: true } });
        if (activeAdminsCount <= 1) {
          return NextResponse.json(
            { success: false, error: "Action blocked: Cannot change the role of the final active System Administrator." },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { role },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "CHANGE_USER_ROLE",
        entity: "User",
        entityId: user.id,
        oldValue: { role: user.role },
        newValue: { role: updated.role },
      });

      return NextResponse.json({ success: true, data: updated, message: `User role updated to ${updated.role}` });
    }

    if (action === "RESET_PASSWORD") {
      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json({ success: false, error: "Password must be at least 6 characters" }, { status: 400 });
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      await logAudit({
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "RESET_USER_PASSWORD",
        entity: "User",
        entityId: user.id,
      });

      return NextResponse.json({ success: true, message: `Password reset successfully for ${user.name}` });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Failed to update user" }, { status: 500 });
  }
}
