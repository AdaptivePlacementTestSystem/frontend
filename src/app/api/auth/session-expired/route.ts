import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE, homeFor } from "@/lib/auth/roles";
import { toCurrentUser } from "@/lib/auth/user";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Xác thực lại cookie trước khi xóa khi Server Component gặp 401 (chống Forced Logout CSRF
 * và tránh vòng lặp redirect vô hạn khi JWT còn hạn trên cookie nhưng đã bị thu hồi phía server).
 */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login?reason=expired", req.url));
  }

  try {
    const res = await fetch(`${env.API_BASE_URL}/auth/me`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (res.ok) {
      const user = toCurrentUser(await res.json().catch(() => null));
      return NextResponse.redirect(new URL(homeFor(user?.role), req.url));
    }

    if (res.status === 401) {
      const response = NextResponse.redirect(new URL("/login?reason=expired", req.url));
      response.cookies.delete({ name: TOKEN_COOKIE, path: "/" });
      return response;
    }

    return NextResponse.json(
      { code: "NETWORK", message: "Không thể kết nối máy chủ xác thực." },
      { status: 503 },
    );
  } catch {
    return NextResponse.json(
      { code: "NETWORK", message: "Không thể kết nối máy chủ xác thực." },
      { status: 503 },
    );
  }
}
