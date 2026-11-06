import { prisma } from "@/lib/db/prisma";

export async function logAudit(params: {
  userId?: string;
  userName: string;
  userRole?: string;
  action: string;
  entity: string;
  entityId?: string;
  oldValue?: Record<string, any> | string | null;
  newValue?: Record<string, any> | string | null;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        userName: params.userName,
        userRole: params.userRole,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        oldValue: typeof params.oldValue === "object" ? JSON.stringify(params.oldValue) : params.oldValue,
        newValue: typeof params.newValue === "object" ? JSON.stringify(params.newValue) : params.newValue,
        ipAddress: params.ipAddress,
      },
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
}
