import "server-only";

import type { Client, ClientStatus, Lawyer, PendingStatusNotification } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { statusLabels } from "@/lib/status";

const statusNotificationDelayMs = 15_000;

type TelegramLawyer = Pick<Lawyer, "id" | "telegramId" | "name">;

type TimerRegistry = {
  pendingStatusTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const timerRegistry = globalThis as typeof globalThis & TimerRegistry;

function getTimerMap() {
  if (!timerRegistry.pendingStatusTimers) {
    timerRegistry.pendingStatusTimers = new Map();
  }

  return timerRegistry.pendingStatusTimers;
}

async function writeLog(input: {
  lawyerId: string;
  clientId?: string;
  type: string;
  status: "sent" | "skipped" | "failed" | "queued";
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

export async function sendTelegramChatMessage(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text })
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }
}

async function sendTelegramMessage(lawyer: TelegramLawyer, text: string, type: string, clientId?: string) {
  const payload = { chat_id: lawyer.telegramId, text };

  if (!lawyer.telegramId) {
    await writeLog({ lawyerId: lawyer.id, clientId, type, status: "skipped", payload });
    return;
  }

  try {
    await sendTelegramChatMessage(lawyer.telegramId, text);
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

function scheduleStatusFlush(lawyerId: string, delayMs = statusNotificationDelayMs) {
  const timers = getTimerMap();
  const existing = timers.get(lawyerId);

  if (existing) {
    clearTimeout(existing);
  }

  const timer = setTimeout(() => {
    timers.delete(lawyerId);
    flushPendingStatusNotifications(lawyerId).catch((error) => {
      console.error("Failed to flush pending Telegram status notifications", error);
    });
  }, delayMs);

  timers.set(lawyerId, timer);
}

function formatStatusBatch(changes: PendingStatusNotification[]) {
  const rows = changes.map((change) => {
    return `- ${change.clientName}: ${statusLabels[change.oldStatus]} -> ${statusLabels[change.newStatus]}`;
  });

  return ["Изменения статусов:", ...rows].join("\n");
}

export async function flushPendingStatusNotifications(lawyerId?: string) {
  const now = new Date();
  const where = lawyerId ? { lawyerId, dueAt: { lte: now } } : { dueAt: { lte: now } };

  const dueChanges = await prisma.pendingStatusNotification.findMany({
    where,
    orderBy: [{ lawyerId: "asc" }, { updatedAt: "asc" }]
  });

  const changesByLawyer = new Map<string, PendingStatusNotification[]>();

  for (const change of dueChanges) {
    const existing = changesByLawyer.get(change.lawyerId) ?? [];
    existing.push(change);
    changesByLawyer.set(change.lawyerId, existing);
  }

  for (const [currentLawyerId, changes] of changesByLawyer) {
    const lawyer = await prisma.lawyer.findUnique({
      where: { id: currentLawyerId },
      select: { id: true, name: true, telegramId: true }
    });

    if (!lawyer) {
      await prisma.pendingStatusNotification.deleteMany({
        where: { id: { in: changes.map((change) => change.id) } }
      });
      continue;
    }

    const text = formatStatusBatch(changes);
    await sendTelegramMessage(lawyer, text, "status_changed_batch");

    await prisma.pendingStatusNotification.deleteMany({
      where: { id: { in: changes.map((change) => change.id) } }
    });
  }
}

export async function notifyStatusChange(input: {
  lawyer: TelegramLawyer;
  client: Pick<Client, "id" | "name">;
  oldStatus: ClientStatus;
  newStatus: ClientStatus;
}) {
  const dueAt = new Date(Date.now() + statusNotificationDelayMs);
  const existing = await prisma.pendingStatusNotification.findUnique({
    where: { clientId: input.client.id },
    select: { oldStatus: true }
  });
  const oldStatus = existing?.oldStatus ?? input.oldStatus;

  await prisma.pendingStatusNotification.updateMany({
    where: { lawyerId: input.lawyer.id },
    data: { dueAt }
  });

  if (oldStatus === input.newStatus) {
    await prisma.pendingStatusNotification.deleteMany({
      where: { clientId: input.client.id }
    });
  } else {
    await prisma.pendingStatusNotification.upsert({
      where: { clientId: input.client.id },
      update: {
        clientName: input.client.name,
        oldStatus,
        newStatus: input.newStatus,
        dueAt
      },
      create: {
        lawyerId: input.lawyer.id,
        clientId: input.client.id,
        clientName: input.client.name,
        oldStatus,
        newStatus: input.newStatus,
        dueAt
      }
    });
  }

  await writeLog({
    lawyerId: input.lawyer.id,
    clientId: input.client.id,
    type: "status_changed_batch",
    status: "queued",
    payload: {
      clientName: input.client.name,
      oldStatus,
      newStatus: input.newStatus,
      dueAt: dueAt.toISOString()
    }
  });

  scheduleStatusFlush(input.lawyer.id);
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
