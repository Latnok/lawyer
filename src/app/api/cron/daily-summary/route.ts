import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendDailySummary } from "@/lib/telegram";

export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-cron-secret") ?? request.nextUrl.searchParams.get("secret");

  if (!process.env.DAILY_SUMMARY_CRON_SECRET || secret !== process.env.DAILY_SUMMARY_CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lawyers = await prisma.lawyer.findMany({
    where: {
      telegramId: {
        not: null
      }
    },
    select: {
      id: true,
      name: true,
      telegramId: true
    }
  });

  for (const lawyer of lawyers) {
    await sendDailySummary(lawyer);
  }

  return NextResponse.json({ sent: lawyers.length });
}
