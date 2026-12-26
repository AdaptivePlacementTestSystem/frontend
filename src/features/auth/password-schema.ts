import { z } from "zod";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import { vi } from "@/messages/vi";

/** Nguồn chân lý duy nhất cho các quy tắc ký tự mật khẩu (BR-06) — dùng chung cho schema và checklist UI. */
export const PASSWORD_CHAR_REGEX = {
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  digit: /\d/,
  special: /[-#!$@£%^&*()_+|~=`{}\[\]:";'<>?,./\\ ]/,
} as const;

/**
 * Mật khẩu mới theo BR-06 (Quyết định #134 D4): độ dài tối thiểu đọc từ cấu hình (Q-4) và bắt buộc đủ chữ thường,
 * chữ hoa, chữ số, ký tự đặc biệt. Kiểm ở giao diện để báo đúng lý do; backend vẫn kiểm lại (nguồn chân lý).
 */
export const newPasswordSchema = z
  .string()
  .min(1, vi.auth.required)
  .min(PASSWORD_MIN_LENGTH, vi.auth.passwordTooShort(PASSWORD_MIN_LENGTH))
  .regex(PASSWORD_CHAR_REGEX.lowercase, vi.auth.passwordPolicy)
  .regex(PASSWORD_CHAR_REGEX.uppercase, vi.auth.passwordPolicy)
  .regex(PASSWORD_CHAR_REGEX.digit, vi.auth.passwordPolicy)
  .regex(PASSWORD_CHAR_REGEX.special, vi.auth.passwordPolicy);

export const emailSchema = z
  .string()
  .trim()
  .min(1, vi.auth.required)
  .pipe(z.email(vi.auth.emailInvalid));
