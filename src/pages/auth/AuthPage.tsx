import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, describeError, fieldErrors } from "../../api/client";
import { authApi } from "../../api/endpoints";
import { useAuth } from "../../auth/AuthProvider";
import { FieldErrors } from "../../components/ui";
import { useTheme } from "../../theme/ThemeProvider";
import { AUTH_PIGS } from "../../theme/themes";

const INPUT = "w-full px-4 py-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm";

// The login 401 texts from api.md mapped to the prototype's toast keys (which themes rewrite).
const LOGIN_MESSAGES: Record<string, { key: string; type: "warning" | "error" }> = {
  "Your account is waiting for admin approval.": { key: "Account is waiting for admin approval.", type: "warning" },
  "Your account has been banned.": { key: "Your account has been banned.", type: "error" },
};

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isReg = mode === "register";
  const { T, toast } = useTheme();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "", password2: "" });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      if (isReg) {
        const res = await authApi.register(form);
        toast(res.detail || "Requested! Waiting for admin approval.", "info");
        setForm({ ...form, password: "", password2: "" });
        navigate("/login");
      } else {
        await login(form.username, form.password);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setErrors(fieldErrors(err.body));
      } else if (err instanceof ApiError && err.status === 401) {
        const detail = (err.body as { detail?: string })?.detail ?? "";
        const mapped = LOGIN_MESSAGES[detail];
        if (mapped) toast(mapped.key, mapped.type);
        else setErrors({ non_field_errors: [detail || "Wrong username or password."] });
      } else {
        toast(describeError(err), "error");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-6 space-y-5">
      <div className="text-center space-y-2">
        <div className="auth-pigs">
          <img src={AUTH_PIGS.a} alt={AUTH_PIGS.altA} />
          <span className="auth-logo-slot">
            <div className="w-14 h-14 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-lg flex items-center justify-center mx-auto">
              {T("logo")}
            </div>
          </span>
          <img src={AUTH_PIGS.b} alt={AUTH_PIGS.altB} />
        </div>
        <h1 className="text-2xl font-bold">{T("auth_h1")}</h1>
        <p className="text-xs text-[var(--muted-foreground)]">{T("auth_sub")}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/login"
          className={`py-3.5 rounded-2xl border font-bold text-sm text-center ${!isReg ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent" : "bg-[var(--card)] border-[var(--border)]"}`}
        >
          {T("signin")}
        </Link>
        <Link
          to="/register"
          className={`py-3.5 rounded-2xl border font-bold text-sm text-center ${isReg ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent" : "bg-[var(--card)] border-[var(--border)]"}`}
        >
          {T("signup")}
        </Link>
      </div>

      <form onSubmit={submit} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3" noValidate>
        <div>
          <input
            type="text"
            autoComplete="username"
            value={form.username}
            onChange={set("username")}
            placeholder="Username"
            aria-label="Username"
            required
            maxLength={150}
            className={INPUT}
          />
          <FieldErrors errors={errors.username} />
        </div>
        {isReg && (
          <div>
            <input type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="Email" aria-label="Email" required className={INPUT} />
            <FieldErrors errors={errors.email} />
          </div>
        )}
        <div>
          <input
            type="password"
            autoComplete={isReg ? "new-password" : "current-password"}
            value={form.password}
            onChange={set("password")}
            placeholder="Password"
            aria-label="Password"
            required
            className={INPUT}
          />
          <FieldErrors errors={errors.password} />
        </div>
        {isReg && (
          <div>
            <input
              type="password"
              autoComplete="new-password"
              value={form.password2}
              onChange={set("password2")}
              placeholder="Confirm password"
              aria-label="Confirm password"
              required
              className={INPUT}
            />
            <FieldErrors errors={errors.password2} />
          </div>
        )}
        <FieldErrors errors={errors.non_field_errors} />
        {isReg && <p className="text-xs text-[var(--muted-foreground)]">{T("reg_note")}</p>}
        <button
          type="submit"
          disabled={busy || !form.username || !form.password || (isReg && (!form.email || !form.password2))}
          className="w-full py-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold active:scale-[0.99] transition disabled:opacity-50"
        >
          {busy ? "…" : isReg ? T("request") : T("signin")}
        </button>
      </form>
    </div>
  );
}
