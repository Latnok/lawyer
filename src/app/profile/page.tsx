import Link from "next/link";
import { logoutAction, updateProfileAction } from "@/app/actions";
import { requireLawyer } from "@/lib/auth";

export default async function ProfilePage() {
  const lawyer = await requireLawyer();

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Настройки</p>
          <h1>Профиль юриста</h1>
        </div>
        <nav className="nav-actions">
          <Link href="/dashboard">Клиенты</Link>
          <form action={logoutAction}>
            <button className="secondary" type="submit">
              Выйти
            </button>
          </form>
        </nav>
      </header>

      <section className="profile-grid">
        <aside className="profile-preview">
          <div className="avatar">
            {lawyer.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={lawyer.photoUrl} alt={lawyer.name} />
            ) : (
              <span>{lawyer.name.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <h2>{lawyer.name}</h2>
          <p className="muted">{lawyer.email}</p>
          <div className={lawyer.telegramId ? "badge success" : "badge warning"}>
            {lawyer.telegramId ? "Telegram настроен" : "Telegram не настроен"}
          </div>
        </aside>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Данные профиля</h2>
              <p className="muted">Telegram ID используется для уведомлений и ежедневной сводки.</p>
            </div>
          </div>

          <form action={updateProfileAction} className="stack">
            <label>
              Имя
              <input name="name" defaultValue={lawyer.name} required />
            </label>
            <label>
              URL фото
              <input name="photoUrl" defaultValue={lawyer.photoUrl ?? ""} placeholder="https://..." />
            </label>
            <label>
              Telegram ID
              <input name="telegramId" defaultValue={lawyer.telegramId ?? ""} placeholder="123456789" />
            </label>
            <button type="submit">Сохранить профиль</button>
          </form>
        </section>
      </section>
    </main>
  );
}
