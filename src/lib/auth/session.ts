import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import type { CurrentUser } from "@/lib/api/types";
import { TOKEN_COOKIE, homeFor } from "./roles";
import { toCurrentUser } from "./user";
import { isStaff } from "./roles";

export type SessionState =
  | { status: "ok"; user: CurrentUser }
  | { status: "unauthenticated"; hasCookie: boolean }
  | { status: "unavailable" };

/**
 * Trạng thái phiên ở phía server (Server Component/layout). Gọi backend `/auth/me` bằng token trong cookie
 * httpOnly; mỗi request chỉ gọi một lần (React `cache`). Phân biệt rõ chưa đăng nhập, token bị thu hồi/hết hạn
 * (401 khi còn cookie), và lỗi máy chủ/mạng (`unavailable` để không đá nhầm người dùng ra login).
 */
export const getSessionState = cache(async (): Promise<SessionState> => {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return { status: "unauthenticated", hasCookie: false };
  try {
    const res = await fetch(`${env.API_BASE_URL}/auth/me`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) {
      const user = toCurrentUser(await res.json().catch(() => null));
      return user ? { status: "ok", user } : { status: "unauthenticated", hasCookie: true };
    }
    if (res.status === 401) {
      return { status: "unauthenticated", hasCookie: true };
    }
    return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
});

/**
 * Người dùng hiện tại ở phía server (Server Component/layout). Gọi backend `/auth/me` bằng token trong cookie
 * httpOnly; mỗi request chỉ gọi một lần (React `cache`). Không có token/không hợp lệ ⇒ null.
 */
export const getSessionUser = cache(async (): Promise<CurrentUser | null> => {
  const state = await getSessionState();
  return state.status === "ok" ? state.user : null;
});

type Audience = "student" | "staff" | "admin";

/** Chặn truy cập theo vai trò ở layout (bổ sung cho proxy.ts; vẫn chỉ là UX, backend kiểm quyền thật). */
export async function requireUser(audience: Audience): Promise<CurrentUser> {
  const state = await getSessionState();
  if (state.status === "unavailable") {
    throw new Error("Không thể kết nối máy chủ xác thực. Vui lòng thử lại.");
  }
  if (state.status === "unauthenticated") {
    if (!state.hasCookie) redirect("/login");
    redirect("/api/auth/session-expired");
  }
  const { user } = state;
  if (user.mustChangePassword) redirect("/change-password?first=1");
  const ok =
    audience === "admin"
      ? user.role === "ADMIN"
      : audience === "staff"
        ? isStaff(user.role)
        : user.role === "STUDENT" || isStaff(user.role);
  if (!ok) redirect(audience === "student" ? homeFor(user.role) : "/403");
  return user;
}
