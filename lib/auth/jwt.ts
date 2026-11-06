import { SignJWT, jwtVerify } from "jose";

export interface JWTPayload {
  userId: string;
  employeeId: string;
  name: string;
  email: string;
  role: string;
  department: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    throw new Error(
      "SECURITY ERROR: JWT_SECRET environment variable is missing. Please define JWT_SECRET in your environment configuration."
    );
  }
  return new TextEncoder().encode(secret.trim());
}

export async function signToken(payload: JWTPayload): Promise<string> {
  const secretKey = getSecretKey();
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secretKey);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const secretKey = getSecretKey();
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as JWTPayload;
  } catch (error) {
    return null;
  }
}
