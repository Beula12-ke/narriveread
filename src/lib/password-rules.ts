export type PasswordCheck = {
  length: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
  noCommon: boolean;
};

export type PasswordStrength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Okay" | "Strong" | "Very strong";
  checks: PasswordCheck;
  hint: string;
};

const COMMON = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "qwertyuiop",
  "letmein",
  "welcome1",
  "admin123",
  "abc12345",
  "iloveyou",
  "monkey123",
  "dragon123",
  "football1",
  "adminhere3",
  "narrivaread",
  "narriva123",
  "narrivaread123",
]);

export function checkPassword(pw: string): PasswordStrength {
  const p = pw ?? "";
  const checks: PasswordCheck = {
    length: p.length >= 8,
    lowercase: /[a-z]/.test(p),
    number: /\d/.test(p),
    special: /[^A-Za-z0-9]/.test(p),
    noCommon: !COMMON.has(p.toLowerCase()),
  };

  const passed = Object.values(checks).filter(Boolean).length;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (p.length > 0) {
    score = Math.min(4, passed - 1) as 0 | 1 | 2 | 3 | 4;
    if (!checks.length || !checks.noCommon) score = Math.min(score, 1) as 0 | 1;
  }
  if (p.length >= 12 && passed >= 4) score = 4 as 4;

  const label: PasswordStrength["label"] =
    score <= 1 ? "Weak" :
    score === 2 ? "Okay" :
    score === 3 ? "Strong" : "Very strong";

  const hint = !checks.length
    ? "Use at least 8 characters."
    : !checks.noCommon
    ? "That password is too common. Pick something unique to you."
    : !checks.number
    ? "Add at least one number."
    : !checks.special
    ? "Add a symbol like ! or @."
    : !checks.lowercase
    ? "Include lowercase letters."
    : "Looks good — try to make it longer if you can.";

  return { score, label, checks, hint };
}

export function isStrongEnough(pw: string): boolean {
  const c = checkPassword(pw);
  return c.checks.length && c.checks.lowercase && c.checks.number && c.checks.special && c.checks.noCommon;
}