import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const { employeeId, name, email, password, department } = await request.json();

    if (!employeeId || !name || !email || !password || !department) {
      return NextResponse.json({ success: false, error: "All fields are required" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanEmpId = employeeId.trim();

    // Check existing User
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: cleanEmail }, { employeeId: cleanEmpId }],
      },
    });

    if (existingUser) {
      return NextResponse.json({ success: false, error: "An account with this Email or Employee ID already exists." }, { status: 400 });
    }

    // Check existing PendingRegistration
    const existingPending = await prisma.pendingRegistration.findFirst({
      where: {
        OR: [{ email: cleanEmail }, { employeeId: cleanEmpId }],
      },
    });

    if (existingPending) {
      return NextResponse.json(
        { success: false, error: "A registration request for this Employee ID or Email is currently pending Admin approval." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const pending = await prisma.$transaction(async (tx) => {
      const p = await tx.pendingRegistration.create({
        data: {
          employeeId: cleanEmpId,
          name: name.trim(),
          email: cleanEmail,
          passwordHash,
          department: department.trim(),
          status: "PENDING",
        },
      });

      // Create admin notification
      await tx.notification.create({
        data: {
          title: "New User Registration Pending",
          message: `Employee ${p.name} (${p.employeeId}) requested account access for ${p.department}.`,
          type: "PENDING_APPROVAL",
        },
      });

      return p;
    });

    return NextResponse.json({
      success: true,
      message: "Registration submitted successfully! Your account is pending Admin approval.",
      data: { id: pending.id, employeeId: pending.employeeId },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Registration failed" }, { status: 500 });
  }
}
