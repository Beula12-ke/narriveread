import { useMemo } from "react";
import { checkPassword } from "@/lib/password-rules";
import { Check, X } from "lucide-react";

const COLORS = [
  "bg-destructive",
  "bg-destructive",
  "bg-orange-500",
  "bg-emerald-500",
  "bg-emerald-600",
];

export function PasswordStrength({ password }: { password: string }) {
  const s = useMemo(() => checkPassword(password), [password]);

  if (!password) return null;

  return (
    <div className="mt-2 space-y-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded ${i < s.score ? COLORS[s.score] : "bg-muted"}`}
          />
        ))}
      </div>
      <p
        className={`text-xs ${
          s.score <= 1 ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        <strong>{s.label}</strong> — {s.hint}
      </p>

      {s.score <= 1 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs">
          <p className="font-medium text-destructive">Password too weak</p>
          <p className="mt-1 text-muted-foreground">
            A good password is 8+ characters with a mix. Example:
          </p>
          <code className="mt-1 block rounded bg-background px-2 py-1 font-mono text-[11px]">
            River7!moon
          </code>
          <p className="mt-1 text-muted-foreground">
            Avoid common words like <code>password</code>, <code>admin123</code>,
            or your email.
          </p>
        </div>
      )}

      <ul className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
        <Req ok={s.checks.length} label="8+ characters" />
        <Req ok={s.checks.lowercase} label="lowercase letter" />
        <Req ok={s.checks.number} label="a number" />
        <Req ok={s.checks.special} label="a symbol (!@#…)" />
      </ul>
    </div>
  );
}

function Req({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-1">
      {ok ? (
        <Check className="h-3 w-3 text-emerald-500" />
      ) : (
        <X className="h-3 w-3 text-muted-foreground" />
      )}
      {label}
    </li>
  );
}