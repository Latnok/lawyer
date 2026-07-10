"use server";

import type { ClientStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, destroySession, requireLawyer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isClientStatus } from "@/lib/status";
import { notifyStatusChange } from "@/lib/telegram";

function requiredString(formData: FormData, key: string) {
  const value = formData.get(key);

  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Поле ${key} обязательно`);
  }

  return value.trim();
}

export async function loginAction(formData: FormData) {
  const email = requiredString(formData, "email").toLowerCase();
  const password = requiredString(formData, "password");

  const lawyer = await prisma.lawyer.findUnique({ where: { email } });

  if (!lawyer) {
    redirect("/login?error=invalid");
  }

  const isValid = await bcrypt.compare(password, lawyer.passwordHash);

  if (!isValid) {
    redirect("/login?error=invalid");
  }

  await createSession(lawyer.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function createClientAction(formData: FormData) {
  const lawyer = await requireLawyer();
  const name = requiredString(formData, "name");
  const phone = requiredString(formData, "phone");
  const statusValue = formData.get("status");
  const status: ClientStatus = isClientStatus(statusValue) ? statusValue : "NEW";

  await prisma.client.create({
    data: {
      lawyerId: lawyer.id,
      name,
      phone,
      status
    }
  });

  revalidatePath("/dashboard");
}

export async function updateClientStatusAction(formData: FormData) {
  const clientId = requiredString(formData, "clientId");
  const statusValue = formData.get("status");

  if (!isClientStatus(statusValue)) {
    throw new Error("Некорректный статус клиента");
  }

  await updateClientStatus(clientId, statusValue);
}

export async function moveClientAction(clientId: string, status: ClientStatus) {
  if (!clientId.trim()) {
    throw new Error("Клиент не найден");
  }

  if (!isClientStatus(status)) {
    throw new Error("Некорректный статус клиента");
  }

  await updateClientStatus(clientId, status);
}

async function updateClientStatus(clientId: string, status: ClientStatus) {
  const lawyer = await requireLawyer();

  const client = await prisma.client.findFirst({
    where: { id: clientId, lawyerId: lawyer.id }
  });

  if (!client) {
    throw new Error("Клиент не найден");
  }

  if (client.status === status) {
    return;
  }

  const updatedClient = await prisma.client.update({
    where: { id: client.id },
    data: { status }
  });

  await notifyStatusChange({
    lawyer,
    client: updatedClient,
    oldStatus: client.status,
    newStatus: updatedClient.status
  });

  revalidatePath("/dashboard");
}

export async function updateProfileAction(formData: FormData) {
  const lawyer = await requireLawyer();
  const name = requiredString(formData, "name");
  const photoUrl = formData.get("photoUrl");
  const telegramId = formData.get("telegramId");

  await prisma.lawyer.update({
    where: { id: lawyer.id },
    data: {
      name,
      photoUrl: typeof photoUrl === "string" && photoUrl.trim() ? photoUrl.trim() : null,
      telegramId: typeof telegramId === "string" && telegramId.trim() ? telegramId.trim() : null
    }
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");
}
