import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const cookieName = "lawyer_session";
const maxAgeSeconds = 60 * 60 * 24 * 14;

function getSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret === "change-me-to-a-long-random-secret") {
    return "dev-only-secret-change-before-production";
  }

  return secret;
}

function sign(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function verifySignature(value: string, signature: string) {
  const expected = sign(value);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);

  return left.length === right.length && timingSafeEqual(left, right);
}

export async function createSession(lawyerId: string) {
  const cookieStore = await cookies();
  const expires = Date.now() + maxAgeSeconds * 1000;
  const value = `${lawyerId}.${expires}`;

  cookieStore.set({
    name: cookieName,
    value: `${value}.${sign(value)}`,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  cookieStore.delete(cookieName);
}

export async function getCurrentLawyer() {
  const cookieStore = await cookies();
  const session = cookieStore.get(cookieName)?.value;

  if (!session) {
    return null;
  }

  const [lawyerId, expiresRaw, signature] = session.split(".");
  const expires = Number(expiresRaw);

  if (!lawyerId || !expires || !signature || Date.now() > expires) {
    return null;
  }

  if (!verifySignature(`${lawyerId}.${expires}`, signature)) {
    return null;
  }

  return prisma.lawyer.findUnique({
    where: { id: lawyerId },
    select: {
      id: true,
      email: true,
      name: true,
      photoUrl: true,
      telegramId: true
    }
  });
}

export async function requireLawyer() {
  const lawyer = await getCurrentLawyer();

  if (!lawyer) {
    redirect("/login");
  }

  return lawyer;
}
