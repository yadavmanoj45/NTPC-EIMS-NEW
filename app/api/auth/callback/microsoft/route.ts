import { handleMicrosoftCallback } from "@/lib/auth/microsoft";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleMicrosoftCallback(request);
}
