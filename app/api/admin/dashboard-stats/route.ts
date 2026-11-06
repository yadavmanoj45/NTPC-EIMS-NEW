import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/session";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const [totalUsers, activeUsers, inactiveUsers, pendingApprovalsCount, recentAuditLogs, totalInventoryItems, totalCategories] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { isActive: true } }),
        prisma.user.count({ where: { isActive: false } }),
        prisma.pendingRegistration.count({ where: { status: "PENDING" } }),
        prisma.auditLog.findMany({
          take: 10,
          orderBy: { createdAt: "desc" },
        }),
        prisma.inventoryItem.count(),
        prisma.categoryNode.count({ where: { level: 0 } }),
      ]);

    const activeSessionsCount = activeUsers; // Active user sessions in system

    // Calculate security alert indicators
    const securityAlerts = [];
    if (pendingApprovalsCount > 0) {
      securityAlerts.push({
        id: "pending-approvals",
        type: "WARNING",
        title: `${pendingApprovalsCount} Pending User Registrations`,
        description: "New user registrations are awaiting administrative review and access approval.",
      });
    }
    if (inactiveUsers > 0) {
      securityAlerts.push({
        id: "inactive-accounts",
        type: "INFO",
        title: `${inactiveUsers} Account(s) Deactivated`,
        description: "Deactivated user accounts are restricted from accessing system endpoints.",
      });
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        inactiveUsers,
        pendingApprovalsCount,
        activeSessionsCount,
        totalInventoryItems,
        totalCategories,
      },
      recentAuditLogs,
      securityAlerts,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch admin stats" },
      { status: 500 }
    );
  }
}
