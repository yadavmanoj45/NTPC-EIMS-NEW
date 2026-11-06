import { cookies } from "next/headers";
import { verifyToken, JWTPayload } from "./jwt";
import { prisma } from "@/lib/db/prisma";

export const TOKEN_COOKIE_NAME = "nml_session_token";

export async function getServerSession(): Promise<JWTPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload || !payload.userId) return null;

  // Phase 5: Live Database Session & Account Status Validation
  // Instantly revokes session access for deactivated accounts or updates demoted roles
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return null;
    }

    return {
      userId: dbUser.id,
      employeeId: dbUser.employeeId,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      department: dbUser.department,
    };
  } catch (dbError) {
    // If DB is temporarily unreachable during verification, fallback to verified token payload
    return payload;
  }
}
