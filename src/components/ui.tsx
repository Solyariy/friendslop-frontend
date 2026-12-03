import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../theme/ThemeProvider";

export const ON = "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent";
export const OFF_CONTENT = "bg-[var(--content)] border-[var(--border)]";
export const OFF_CARD = "bg-[var(--card)] border-[var(--border)]";
export const INPUT = "w-full px-4 py-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm";
export const BTN_PRIMARY =
  "w-full py-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-50 active:scale-[0.99] transition";
export const BTN_SECONDARY =
  "w-full py-3.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold disabled:opacity-50 active:scale-[0.99] transition";
export const BTN_OUTLINE =
  "w-full py-3.5 rounded-xl border border-[var(--border)] bg-[var(--content)] text-sm font-bold disabled:opacity-40 active:scale-[0.99] transition";
export const BTN_DANGER = "w-full py-3 rounded-xl border border-[var(--border)] text-[var(--error)] text-xs font-bold disabled:opacity-40";
export const CARD = "bg-[var(--card)] border border-[var(--border)] rounded-2xl";
export const LABEL = "text-xs font-semibold text-[var(--muted-foreground)] uppercase";

/** Toggle-style tap block used for every choice in the design. */
export function Chip({
  active,
  variant = "content",
  className = "py-3 rounded-xl text-xs",
  children,
  ...rest
}: { active: boolean; variant?: "content" | "card" } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`border font-bold disabled:opacity-40 ${className} ${active ? ON : variant === "card" ? OFF_CARD : OFF_CONTENT}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div
      id="sheet-backdrop"
      className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        id="sheet-box"
        role="dialog"
        aria-modal="true"
        className="bg-[var(--card)] border-t border-x border-[var(--border)] rounded-t-2xl w-full max-w-[430px] max-h-[82vh] overflow-y-auto p-4 pb-8 space-y-4"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto mb-1" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function SheetHeader({ title, action, knights = false }: { title: ReactNode; action?: ReactNode; knights?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      {knights ? <KnightTitle as="h3" className="text-base font-bold">{title}</KnightTitle> : <h3 className="text-base font-bold">{title}</h3>}
      {action}
    </div>
  );
}

export function SheetClose({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="px-3 py-1.5 rounded-lg bg-[var(--content)] text-xs font-medium shrink-0">
      {label}
    </button>
  );
}

/** Tavern theme flanks some headings with armoured pigs. */
export function KnightTitle({ as: Tag = "h1", className = "", children }: { as?: "h1" | "h3"; className?: string; children: ReactNode }) {
  const { theme } = useTheme();
  if (!theme.knightA) return <Tag className={className}>{children}</Tag>;
  return (
    <Tag className={`${className} slop-knight-title`}>
      <img className="slop-knight" src={theme.knightA} alt={theme.knightAAlt ?? ""} />
      <span className="min-w-0">{children}</span>
      <img className="slop-knight" src={theme.knightB} alt={theme.knightBAlt ?? ""} />
    </Tag>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--muted-foreground)]" role="status">
      <span className="inline-block w-4 h-4 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
      {label ?? "Loading…"}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className={`slop-empty p-6 text-center text-xs text-[var(--muted-foreground)] ${CARD}`}>{children}</div>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={`p-4 text-xs space-y-2 ${CARD} border-[var(--error)]`}>
      <div className="text-[var(--error)] font-semibold">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] font-bold">
          Try again
        </button>
      )}
    </div>
  );
}

export function FieldErrors({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <div className="text-xs text-[var(--error)] space-y-0.5 mt-1">
      {errors.map((e, i) => (
        <div key={i}>{e}</div>
      ))}
    </div>
  );
}

/** Wraps UI the backend doesn't support yet (recipe favourites, nutrition). */
export function ComingSoon({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { T } = useTheme();
  return (
    <div className={`relative opacity-45 pointer-events-none select-none ${className}`} title={T("coming_soon")} aria-disabled="true">
      {children}
    </div>
  );
}

export function ComingSoonTag() {
  const { T } = useTheme();
  return (
    <span className="px-1.5 py-0.5 rounded bg-[var(--content)] border border-[var(--card-border)] text-[10px] font-semibold text-[var(--muted-foreground)] normal-case">
      {T("coming_soon")}
    </span>
  );
}

const COLORS = ["#f48fb1", "#f2a33a", "#9bd66f", "#01cdfe", "#b967ff", "#ff7a6b", "#0a66c2", "#ffd23f"];
export function colorFor(seed: string | number) {
  const s = String(seed);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** The prototype's cover placeholder, or the real image. */
export function Cover({ src, label, subtitle, seed, className = "w-full h-36" }: { src?: string | null; label: string; subtitle?: string; seed: string | number; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return (
      <div className={`relative ${className} bg-[var(--content)] overflow-hidden`}>
        <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" onError={() => setBroken(true)} loading="lazy" />
        {subtitle && (
          <div className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-[var(--card)]/85 backdrop-blur-sm text-xs font-semibold">{subtitle}</div>
        )}
      </div>
    );
  }
  const color = colorFor(seed);
  return (
    <svg viewBox="0 0 380 140" className={`${className} block`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label}>
      <rect width="380" height="140" fill={color} fillOpacity="0.22" />
      <circle cx="330" cy="25" r="65" fill={color} fillOpacity="0.18" />
      <circle cx="40" cy="125" r="45" fill={color} fillOpacity="0.15" />
      <text x="18" y="76" fill="currentColor" fontSize="18" fontWeight="700" opacity="0.9">
        {label.slice(0, 28)}
      </text>
      {subtitle && (
        <text x="18" y="102" fill="currentColor" fontSize="12" opacity="0.65">
          {subtitle}
        </text>
      )}
    </svg>
  );
}

export function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = "w-11 h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-lg font-bold disabled:opacity-40";
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label="Decrease">
        −
      </button>
      <span className="text-base font-bold w-6 text-center">{value}</span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} aria-label="Increase">
        +
      </button>
    </div>
  );
}

export function StarSvg({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 ${filled ? "text-[var(--warning)]" : "text-[var(--muted-foreground)]"}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <polygon points="12,2 15.1,8.6 22.4,9.6 17.1,14.7 18.4,22 12,18.5 5.6,22 6.9,14.7 1.6,9.6 8.9,8.6" />
    </svg>
  );
}

export function Pill({ children, tone = "content" }: { children: ReactNode; tone?: "content" | "secondary" | "primary" | "warning" | "error" | "success" }) {
  const map = {
    content: "bg-[var(--content)] border border-[var(--border)]",
    secondary: "bg-[var(--secondary)] text-[var(--secondary-foreground)] font-bold",
    primary: "bg-[var(--primary)]/15 text-[var(--primary)] font-bold",
    warning: "bg-[var(--warning)]/20 text-[var(--warning)] font-bold",
    error: "bg-[var(--error)]/15 text-[var(--error)] font-bold",
    success: "bg-[var(--success)]/15 text-[var(--success)] font-bold",
  };
  return <span className={`px-2.5 py-1 rounded-lg text-xs ${map[tone]}`}>{children}</span>;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function label(enumValue: string): string {
  return enumValue === "MULTIPLAYER" ? "MULTI" : enumValue.replace(/_/g, " ");
}
