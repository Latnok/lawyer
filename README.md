# CRM юриста

MVP веб-CRM для юриста: авторизация, таблица клиентов, статусы, счетчики, профиль и Telegram-уведомления.

## Запуск

1. Установить зависимости:

```bash
npm install
```

2. Создать `.env` на основе `.env.example`.

3. Поднять PostgreSQL:

```bash
docker compose up -d
```

4. Применить миграции и заполнить тестовые данные:

```bash
npm run prisma:migrate
npm run prisma:seed
```

5. Запустить приложение:

```bash
npm run dev
```

Тестовый пользователь после seed:

- email: `lawyer@example.com`
- пароль: `password123`

## Telegram

Для уведомлений заполните `TELEGRAM_BOT_TOKEN` в `.env`, а в профиле юриста укажите Telegram ID. Если токен или Telegram ID не настроены, основной сценарий CRM продолжит работать, а попытка уведомления будет записана в `NotificationLog`.

## Ежедневная сводка

Endpoint для планировщика:

```text
POST /api/cron/daily-summary?secret=<DAILY_SUMMARY_CRON_SECRET>
```

Также можно передать секрет в заголовке `x-cron-secret`.

## Production через Docker Compose

Для сервера используйте `docker-compose.prod.yml`. Пример `.env`:

```env
POSTGRES_PASSWORD=change-me
AUTH_SECRET=change-me-to-a-long-random-secret
TELEGRAM_BOT_TOKEN=
APP_URL=http://127.0.0.1:13001
DAILY_SUMMARY_CRON_SECRET=change-me
APP_PORT=13001
NEXT_PUBLIC_BASE_PATH=
```

Запуск:

```bash
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```
