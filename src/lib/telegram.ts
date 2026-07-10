import "server-only";

import type { Client, ClientStatus, Lawyer } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { statusLabels } from "@/lib/status";

type TelegramLawyer = Pick<Lawyer, "id" | "telegramId" | "name">;

async function writeLog(input: {
  lawyerId: string;
  clientId?: string;
  type: string;
  status: "sent" | "skipped" | "failed";
  payload: unknown;
  errorMessage?: string;
}) {
  await prisma.notificationLog.create({
    data: {
      lawyerId: input.lawyerId,
      clientId: input.clientId,
      type: input.type,
      channel: "telegram",
      status: input.status,
      payload: input.payload as object,
      errorMessage: input.errorMessage
    }
  });
}

async function sendTelegramMessage(lawyer: TelegramLawyer, text: string, type: string, clientId?: string) {
  const payload = { chat_id: lawyer.telegramId, text };

  if (!lawyer.telegramId) {
    await writeLog({ lawyerId: lawyer.id, clientId, type, status: "skipped", payload });
    return;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    await writeLog({
      lawyerId: lawyer.id,
      clientId,
      type,
      status: "failed",
      payload,
      errorMessage: "TELEGRAM_BOT_TOKEN is not configured"
    });
    return;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const body = await response.text();
      await writeLog({ lawyerId: lawyer.id, clientId, type, status: "failed", payload, errorMessage: body });
      return;
    }

    await writeLog({ lawyerId: lawyer.id, clientId, type, status: "sent", payload });
  } catch (error) {
    await writeLog({
      lawyerId: lawyer.id,
      clientId,
      type,
      status: "failed",
      payload,
      errorMessage: error instanceof Error ? error.message : "Unknown Telegram error"
    });
  }
}

export async function notifyStatusChange(input: {
  lawyer: TelegramLawyer;
  client: Pick<Client, "id" | "name">;
  oldStatus: ClientStatus;
  newStatus: ClientStatus;
}) {
  const text = [
    "Статус клиента изменен",
    `Клиент: ${input.client.name}`,
    `Было: ${statusLabels[input.oldStatus]}`,
    `Стало: ${statusLabels[input.newStatus]}`,
    `Время: ${new Date().toLocaleString("ru-RU")}`
  ].join("\n");

  await sendTelegramMessage(input.lawyer, text, "status_changed", input.client.id);
}

export async function sendDailySummary(lawyer: TelegramLawyer) {
  const [total, grouped, inProgress] = await Promise.all([
    prisma.client.count({ where: { lawyerId: lawyer.id } }),
    prisma.client.groupBy({
      by: ["status"],
      where: { lawyerId: lawyer.id },
      _count: { status: true }
    }),
    prisma.client.findMany({
      where: { lawyerId: lawyer.id, status: "IN_PROGRESS" },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { name: true, phone: true }
    })
  ]);

  const counts = {
    NEW: 0,
    IN_PROGRESS: 0,
    CLOSED: 0
  };

  for (const row of grouped) {
    counts[row.status] = row._count.status;
  }

  const activeList = inProgress.length
    ? inProgress.map((client) => `- ${client.name}, ${client.phone}`).join("\n")
    : "Нет клиентов в работе.";

  const text = [
    `Доброе утро, ${lawyer.name}!`,
    "Сводка по клиентам:",
    `Всего: ${total}`,
    `Новые: ${counts.NEW}`,
    `В работе: ${counts.IN_PROGRESS}`,
    `Закрыты: ${counts.CLOSED}`,
    "",
    "Клиенты в работе:",
    activeList
  ].join("\n");

  await sendTelegramMessage(lawyer, text, "daily_summary");
}
