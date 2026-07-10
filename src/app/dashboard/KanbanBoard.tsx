"use client";

import type { ClientStatus } from "@prisma/client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { moveClientAction } from "@/app/actions";
import { statusOptions } from "@/lib/status";

export type KanbanClient = {
  id: string;
  name: string;
  phone: string;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
};

type FilterMode = "today" | "week" | "month" | "quarter" | "custom";

type KanbanBoardProps = {
  clients: KanbanClient[];
};

function pluralize(value: number, one: string, few: string, many: string) {
  const mod10 = value % 10;
  const mod100 = value % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return one;
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return few;
  }

  return many;
}

function elapsedTime(value: string) {
  const elapsedMs = Date.now() - new Date(value).getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (elapsedMs < minute) {
    return "менее минуты назад";
  }

  if (elapsedMs < hour) {
    const minutes = Math.floor(elapsedMs / minute);
    return `${minutes} ${pluralize(minutes, "минуту", "минуты", "минут")} назад`;
  }

  if (elapsedMs < day) {
    const hours = Math.floor(elapsedMs / hour);
    return `${hours} ${pluralize(hours, "час", "часа", "часов")} назад`;
  }

  const days = Math.floor(elapsedMs / day);
  return `${days} ${pluralize(days, "день", "дня", "дней")} назад`;
}

function getFilterRange(mode: FilterMode, customFrom: string, customTo: string) {
  const now = new Date();
  const end = new Date(now);
  let start = new Date(now);

  if (mode === "today") {
    start.setHours(0, 0, 0, 0);
  }

  if (mode === "week") {
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  }

  if (mode === "month") {
    start.setDate(now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }

  if (mode === "quarter") {
    start.setMonth(now.getMonth() - 3);
    start.setHours(0, 0, 0, 0);
  }

  if (mode === "custom") {
    start = customFrom ? new Date(`${customFrom}T00:00:00`) : new Date(0);
    end.setTime(customTo ? new Date(`${customTo}T23:59:59`).getTime() : now.getTime());
  }

  return { start, end };
}

export function KanbanBoard({ clients }: KanbanBoardProps) {
  const [items, setItems] = useState(clients);
  const [filterMode, setFilterMode] = useState<FilterMode>("quarter");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [activeStatus, setActiveStatus] = useState<ClientStatus | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(clients);
  }, [clients]);

  const filteredItems = useMemo(() => {
    const { start, end } = getFilterRange(filterMode, customFrom, customTo);

    return items.filter((client) => {
      const updatedAt = new Date(client.updatedAt);
      return updatedAt >= start && updatedAt <= end;
    });
  }, [customFrom, customTo, filterMode, items]);

  const counts = useMemo(() => {
    return statusOptions.reduce(
      (acc, status) => {
        acc[status.value] = filteredItems.filter((client) => client.status === status.value).length;
        return acc;
      },
      { NEW: 0, IN_PROGRESS: 0, CLOSED: 0 } as Record<ClientStatus, number>
    );
  }, [filteredItems]);

  const clientsByStatus = useMemo(() => {
    return statusOptions.reduce(
      (acc, status) => {
        acc[status.value] = filteredItems.filter((client) => client.status === status.value);
        return acc;
      },
      {} as Record<ClientStatus, KanbanClient[]>
    );
  }, [filteredItems]);

  function moveClient(clientId: string, nextStatus: ClientStatus) {
    const client = items.find((item) => item.id === clientId);

    if (!client || client.status === nextStatus) {
      return;
    }

    const previousItems = items;
    const now = new Date().toISOString();

    setItems((current) =>
      current.map((item) => (item.id === clientId ? { ...item, status: nextStatus, updatedAt: now } : item))
    );

    startTransition(async () => {
      try {
        await moveClientAction(clientId, nextStatus);
      } catch {
        setItems(previousItems);
      }
    });
  }

  return (
    <>
      <header className="kanban-board-header">
        <div>
          <h2>Доска клиентов</h2>
          <p className="muted">Перетащите карточку клиента в нужную колонку, чтобы изменить статус дела.</p>
        </div>

        <div className="kanban-filters" aria-label="Фильтр карточек по времени обновления">
          <div className="filter-buttons">
            {[
              ["today", "Сегодня"],
              ["week", "Неделя"],
              ["month", "Месяц"],
              ["quarter", "3 месяца"],
              ["custom", "Период"]
            ].map(([value, label]) => (
              <button
                className={filterMode === value ? "filter-button is-active" : "filter-button"}
                key={value}
                onClick={() => setFilterMode(value as FilterMode)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          {filterMode === "custom" ? (
            <div className="custom-period">
              <label>
                <span>С</span>
                <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
              </label>
              <label>
                <span>По</span>
                <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
              </label>
            </div>
          ) : null}
        </div>
      </header>

      {filteredItems.length === 0 ? <div className="empty board-empty">Нет карточек за выбранный период.</div> : null}

      <div className="kanban-board" aria-busy={isPending}>
        {statusOptions.map((status) => (
          <article
            className={`kanban-column${activeStatus === status.value ? " is-drop-target" : ""}`}
            key={status.value}
            onDragOver={(event) => {
              event.preventDefault();
              setActiveStatus(status.value);
            }}
            onDragLeave={() => setActiveStatus(null)}
            onDrop={(event) => {
              event.preventDefault();
              const clientId = event.dataTransfer.getData("text/plain") || draggedId;
              setActiveStatus(null);
              setDraggedId(null);

              if (clientId) {
                moveClient(clientId, status.value);
              }
            }}
          >
            <header className="kanban-column-header">
              <h3>{status.label}</h3>
              <span>{counts[status.value]}</span>
            </header>

            <div className="kanban-cards">
              {clientsByStatus[status.value].length === 0 ? (
                <div className="kanban-empty">Нет клиентов в этом статусе</div>
              ) : (
                clientsByStatus[status.value].map((client) => (
                  <article
                    className={`client-card${draggedId === client.id ? " is-dragging" : ""}`}
                    draggable
                    key={client.id}
                    onDragStart={(event) => {
                      setDraggedId(client.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", client.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setActiveStatus(null);
                    }}
                  >
                    <div className="client-card-main">
                      <h4>{client.name}</h4>
                      <a href={`tel:${client.phone}`} className="phone-link">
                        {client.phone}
                      </a>
                    </div>

                    <dl className="client-meta">
                      <div>
                        <dt>Создан</dt>
                        <dd>{new Date(client.createdAt).toLocaleDateString("ru-RU")}</dd>
                      </div>
                      <div>
                        <dt>Обновлен</dt>
                        <dd>{elapsedTime(client.updatedAt)}</dd>
                      </div>
                    </dl>
                  </article>
                ))
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
