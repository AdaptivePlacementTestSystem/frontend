"use client";

import { Check, X } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";
import { PASSWORD_CHAR_REGEX } from "./password-schema";

export type PasswordRuleKey = "minLength" | "lowercase" | "uppercase" | "digit" | "special";

export interface PasswordChecklistRule {
  key: PasswordRuleKey;
  label: string;
  valid: boolean;
}

/** Danh sách 5 quy tắc mật khẩu mới, cùng thứ tự và regex với `newPasswordSchema`. */
export function evaluatePasswordRules(password: string): PasswordChecklistRule[] {
  const t = vi.auth.passwordChecklist;
  return [
    {
      key: "minLength",
      label: t.minLength(PASSWORD_MIN_LENGTH),
      valid: password.length >= PASSWORD_MIN_LENGTH,
    },
    {
      key: "lowercase",
      label: t.lowercase,
      valid: PASSWORD_CHAR_REGEX.lowercase.test(password),
    },
    {
      key: "uppercase",
      label: t.uppercase,
      valid: PASSWORD_CHAR_REGEX.uppercase.test(password),
    },
    {
      key: "digit",
      label: t.digit,
      valid: PASSWORD_CHAR_REGEX.digit.test(password),
    },
    {
      key: "special",
      label: t.special,
      valid: PASSWORD_CHAR_REGEX.special.test(password),
    },
  ];
}

/** Checklist cập nhật trực tiếp khi người dùng nhập mật khẩu mới (I3). */
export function PasswordChecklist({ value }: { value: string }) {
  const rules = evaluatePasswordRules(value);
  return (
    <ul
      data-testid="password-checklist"
      aria-label={vi.auth.passwordChecklist.ariaLabel}
      className="mt-2 grid gap-1.5 sm:grid-cols-2"
    >
      {rules.map((rule) => (
        <li
          key={rule.key}
          data-testid={`password-rule-${rule.key}`}
          data-valid={rule.valid}
          className={cn(
            "flex items-center gap-1.5 text-[13px] leading-5 transition-colors",
            rule.valid ? "font-medium text-emerald-700" : "text-muted-foreground",
          )}
        >
          {rule.valid ? (
            <Check className="size-4 shrink-0 text-emerald-600" aria-hidden />
          ) : (
            <X className="size-4 shrink-0 text-muted-foreground/70" aria-hidden />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
