import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  bffError,
  postUpstream,
  rateLimitedResponse,
  resolveClientIp,
  upstreamCode,
} from "@/lib/api/bff-upstream";
import { setTokenCookie } from "@/lib/auth/cookie";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import { TOKEN_COOKIE } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(PASSWORD_MIN_LENGTH),
});

/**
 * Đổi mật khẩu (UCSV08, BR-06): gắn token từ cookie; thành công ⇒ backend cấp lại token (mustChangePassword=false)
 * và BFF ghi đè cookie. Không dùng proxy chung vì cần giữ ngữ cảnh đổi mật khẩu: 400 `INVALID_CREDENTIALS` là sai
 * mật khẩu hiện tại, còn 401 là token đã hết hạn hoặc không hợp lệ (xóa cookie và báo hết phiên).
 */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) return bffError(401, "UNAUTHENTICATED", "Chưa đăng nhập.");
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bffError(400, "VALIDATION_FAILED", "Dữ liệu chưa hợp lệ.");

  const upstream = await postUpstream(
    "/auth/change-password",
    parsed.data,
    token,
    resolveClientIp(req),
  );
  if (!upstream) return bffError(502, "NETWORK", "Không kết nối được máy chủ.");

  if (!upstream.ok) {
    if (upstream.status === 429) return rateLimitedResponse(upstream);
    if (upstream.status === 401) {
      const res = bffError(
        401,
        "UNAUTHENTICATED",
        "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      );
      res.cookies.delete({ name: TOKEN_COOKIE, path: "/" });
      return res;
    }
    const data =
      upstream.data && typeof upstream.data === "object"
        ? (upstream.data as Record<string, unknown>)
        : null;
    const rawMessage = data?.message;
    const messageStr = Array.isArray(rawMessage)
      ? rawMessage.join(". ")
      : typeof rawMessage === "string"
        ? rawMessage
        : null;

    const code = upstreamCode(upstream.data);
    // Backend trả INVALID_CREDENTIALS khi mật khẩu hiện tại sai (change-password.use-case)
    if (code === "INVALID_CREDENTIALS") {
      return bffError(400, "CURRENT_PASSWORD_INVALID", "Mật khẩu hiện tại không đúng.");
    }
    if (code) return bffError(upstream.status, code, messageStr ?? "Không đổi được mật khẩu.");
    // 400 không kèm mã là lỗi kiểm tra dữ liệu (ví dụ mật khẩu mới không đạt chính sách), KHÔNG phải sai mật khẩu hiện tại
    if (upstream.status === 400 || upstream.status === 422) {
      return bffError(400, "VALIDATION_FAILED", messageStr ?? "Mật khẩu mới chưa đạt yêu cầu.");
    }
    return bffError(502, "UNKNOWN", "Máy chủ gặp lỗi, vui lòng thử lại.");
  }

  const body = (upstream.data && typeof upstream.data === "object" ? upstream.data : {}) as Record<
    string,
    unknown
  >;
  const res = new NextResponse(null, { status: 204 });
  if (typeof body.accessToken === "string") setTokenCookie(res, body.accessToken);
  return res;
}
