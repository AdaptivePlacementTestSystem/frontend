import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE, homeFor } from "@/lib/auth/roles";
import { toCurrentUser } from "@/lib/auth/user";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

function relativeRedirect(path: string): NextResponse {
  const location = path.startsWith("/") && !path.startsWith("//") ? path : "/login";
  return new NextResponse(null, {
    status: 307,
    headers: {
      location,
      "cache-control": "no-store",
    },
  });
}

/**
 * Xác thực lại cookie trước khi xóa khi Server Component gặp 401 (chống Forced Logout CSRF
 * và tránh vòng lặp redirect vô hạn khi JWT còn hạn trên cookie nhưng đã bị thu hồi phía server).
 */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) {
    return relativeRedirect("/login?reason=expired");
  }

  try {
    const res = await fetch(`${env.API_BASE_URL}/auth/me`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (res.ok) {
      const user = toCurrentUser(await res.json().catch(() => null));
      return relativeRedirect(homeFor(user?.role));
    }

    if (res.status === 401) {
      const response = relativeRedirect("/login?reason=expired");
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
