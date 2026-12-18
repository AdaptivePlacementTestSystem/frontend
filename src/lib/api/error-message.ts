import { vi } from "@/messages/vi";
import { ApiError } from "./errors";

const PASSTHROUGH_CODES = new Set(["VALIDATION_FAILED", "CONFLICT", "NOT_FOUND"]);
const GENERIC_BACKEND_MESSAGES = new Set([
  "Dữ liệu chưa hợp lệ.",
  "Lỗi không xác định từ máy chủ",
  "Conflict",
  "Not Found",
  "Bad Request",
  "Unprocessable Entity",
]);

function hasSpecificBackendMessage(message: string): boolean {
  const trimmed = message.trim();
  return (
    trimmed.length > 0 &&
    !GENERIC_BACKEND_MESSAGES.has(trimmed) &&
    !trimmed.startsWith("Lỗi máy chủ (") &&
    !trimmed.startsWith("Cannot ")
  );
}

/** Thông điệp tiếng Việt cho người dùng theo mã lỗi. Ưu tiên thông điệp cụ thể khi có validation failed / conflict / not found. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    // Quá giới hạn: nói rõ phải chờ bao lâu để người dùng biết khi nào thử lại được
    if (e.code === "RATE_LIMITED") {
      const seconds = e.retryAfterSeconds;
      return seconds ? vi.rateLimitedWait(seconds) : vi.errors.RATE_LIMITED!;
    }
    if (PASSTHROUGH_CODES.has(e.code) && hasSpecificBackendMessage(e.message)) {
      return e.message.trim();
    }
    return vi.errors[e.code] ?? e.message ?? vi.errors.UNKNOWN!;
  }
  return vi.errors.UNKNOWN!;
}
