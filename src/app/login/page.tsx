import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { getCurrentLawyer } from "@/lib/auth";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const lawyer = await getCurrentLawyer();

  if (lawyer) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">CRM для юриста</p>
        <h1>Вход в кабинет</h1>
        <p className="muted">Введите email и пароль, чтобы открыть список клиентов.</p>

        {params.error === "invalid" ? (
          <div className="error-box">Неверный email или пароль.</div>
        ) : null}

        <form action={loginAction} className="stack">
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Пароль
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button type="submit">Войти</button>
        </form>

        <p className="hint">Тестовый вход после seed: lawyer@example.com / password123</p>
      </section>
    </main>
  );
}
