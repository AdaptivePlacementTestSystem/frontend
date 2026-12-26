import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { ErrorCode } from "@apt/shared-types";
import { env } from "@/lib/env";

const KNOWN: ReadonlySet<string> = new Set<string>(Object.values(ErrorCode));

export interface Upstream {
  status: number;
  ok: boolean;
  data: unknown;
}

export function bffError(status: number, code: string, message: string) {
  return NextResponse.json({ code, message }, { status });
}

/**
 * 429 từ backend: giữ nguyên thông điệp (có số giây phải chờ) và đính kèm `retryAfterSeconds`
 * để giao diện báo đúng thời gian chờ thay vì "Quá nhiều yêu cầu" chung chung.
 */
export function rateLimitedResponse(upstream: Upstream) {
  const raw =
    upstream.data && typeof upstream.data === "object"
      ? (upstream.data as Record<string, unknown>).message
      : null;
  const message =
    typeof raw === "string" && raw ? raw : "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.";
  const seconds = /(\d+)\s*giây/i.exec(message);
  return NextResponse.json(
    {
      code: "RATE_LIMITED",
      message,
      ...(seconds ? { retryAfterSeconds: Number(seconds[1]) } : {}),
    },
    { status: 429 },
  );
}

/**
 * Trích xuất IP thực của client từ các header proxy đáng tin cậy (tránh giả mạo bằng phần tử đầu của x-forwarded-for).
 */
export function resolveClientIp(req: Request): string | undefined {
  const cfConnectingIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfConnectingIp && isIP(cfConnectingIp) !== 0) return cfConnectingIp;

  const xRealIp = req.headers.get("x-real-ip")?.trim();
  if (xRealIp && isIP(xRealIp) !== 0) return xRealIp;

  const xForwardedFor = req.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const parts = xForwardedFor
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && isIP(last) !== 0) return last;
  }

  return undefined;
}

/** POST JSON tới backend (phía server/BFF). Trả `null` khi mất mạng/quá thời gian. */
export async function postUpstream(
  path: string,
  body: unknown,
  token?: string,
  clientIp?: string,
): Promise<Upstream | null> {
  try {
    const res = await fetch(`${env.API_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(clientIp ? { "x-forwarded-for": clientIp } : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return { status: res.status, ok: res.ok, data: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

/** Mã nghiệp vụ backend trả về nếu thuộc danh sách chung (@apt/shared-types), ngược lại `null`. */
export function upstreamCode(data: unknown): string | null {
  const code = data && typeof data === "object" ? (data as Record<string, unknown>).code : null;
  return typeof code === "string" && KNOWN.has(code) ? code : null;
}
