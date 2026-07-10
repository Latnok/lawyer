import type { ClientStatus } from "@prisma/client";
import Link from "next/link";
import { createClientAction, logoutAction } from "@/app/actions";
import { KanbanBoard } from "@/app/dashboard/KanbanBoard";
import { requireLawyer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { statusOptions } from "@/lib/status";

export default async function DashboardPage() {
  const lawyer = await requireLawyer();

  const [clients, grouped] = await Promise.all([
    prisma.client.findMany({
      where: { lawyerId: lawyer.id },
      orderBy: { updatedAt: "desc" }
    }),
    prisma.client.groupBy({
      by: ["status"],
      where: { lawyerId: lawyer.id },
      _count: { status: true }
    })
  ]);

  const counts: Record<ClientStatus, number> = {
    NEW: 0,
    IN_PROGRESS: 0,
    CLOSED: 0
  };

  for (const row of grouped) {
    counts[row.status] = row._count.status;
  }

  const kanbanClients = clients.map((client) => ({
    id: client.id,
    name: client.name,
    phone: client.phone,
    status: client.status,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString()
  }));

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Рабочий кабинет</p>
          <h1>Клиенты</h1>
        </div>
        <nav className="nav-actions">
          <Link href="/profile">Профиль</Link>
          <form action={logoutAction}>
            <button className="secondary" type="submit">
              Выйти
            </button>
          </form>
        </nav>
      </header>

      <section className="stats-grid" aria-label="Счетчики клиентов по статусам">
        {statusOptions.map((status) => (
          <article className="stat" key={status.value}>
            <span>{status.label}</span>
            <strong>{counts[status.value]}</strong>
          </article>
        ))}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Новый клиент</h2>
            <p className="muted">Добавьте имя и телефон. Статус будет установлен автоматически.</p>
          </div>
        </div>
        <form action={createClientAction} className="inline-form inline-form-client">
          <label>
            Имя
            <input name="name" required placeholder="Иван Петров" />
          </label>
          <label>
            Телефон
            <input name="phone" required placeholder="+7 900 000-00-00" />
          </label>
          <button type="submit">Добавить</button>
        </form>
      </section>

      <section className="kanban-section">
        {clients.length === 0 ? (
          <div className="empty">Клиентов пока нет. Добавьте первого клиента выше.</div>
        ) : (
          <KanbanBoard clients={kanbanClients} />
        )}
      </section>
    </main>
  );
}
