import { prisma } from "@/lib/db/prisma";

export type SequenceType = "REQ" | "TRF" | "RET" | "VRF" | "ADJ";

/**
 * Generates an atomic, collision-free document reference number.
 * Format: REQ-2026-000001
 * Uses DocumentSequence table with row-level transaction locks.
 */
export async function generateDocumentNumber(type: SequenceType): Promise<string> {
  const currentYear = new Date().getFullYear();
  const prefix = `${type}-${currentYear}`;

  return await prisma.$transaction(async (tx) => {
    // Atomically upsert/increment sequence counter
    const seq = await tx.documentSequence.upsert({
      where: { prefix },
      update: {
        currentVal: { increment: 1 },
      },
      create: {
        prefix,
        currentVal: 1,
      },
    });

    const formattedNumber = String(seq.currentVal).padStart(6, "0");
    return `${prefix}-${formattedNumber}`;
  });
}
