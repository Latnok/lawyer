import { NextResponse } from "next/server";
import { sendTelegramChatMessage } from "@/lib/telegram";

type TelegramUpdate = {
  message?: {
    chat?: {
      id?: number | string;
    };
    text?: string;
  };
};

function normalizeCommand(text: string) {
  return text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();
}

export async function POST(request: Request) {
  const update = (await request.json()) as TelegramUpdate;
  const chatId = update.message?.chat?.id;
  const text = update.message?.text ?? "";

  if (!chatId) {
    return NextResponse.json({ ok: true });
  }

  const command = normalizeCommand(text);

  if (command === "/start" || command === "/myid") {
    await sendTelegramChatMessage(
      String(chatId),
      [`Ваш Telegram ID: ${chatId}`, "", "Укажите этот ID в профиле CRM, чтобы получать уведомления."].join("\n")
    );
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "telegram-webhook" });
}
