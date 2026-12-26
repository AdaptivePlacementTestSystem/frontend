import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { homeFor } from "@/lib/auth/roles";
import { toCurrentUser } from "@/lib/auth/user";

const mockCookiesGet = vi.fn();
const mockRedirect = vi.fn((path: string): never => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mockCookiesGet,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

vi.mock("@/lib/env", () => ({
  env: {
    API_BASE_URL: "http://localhost:3001/api/v1",
  },
}));

describe("toCurrentUser — mustChangePassword", () => {
  it("maps mustChangePassword boolean and defaults missing field to false", () => {
    expect(
      toCurrentUser({
        id: "u1",
        email: "sv@example.com",
        fullName: "Sinh Vien",
        role: "STUDENT",
        mustChangePassword: true,
      })?.mustChangePassword,
    ).toBe(true);

    expect(
      toCurrentUser({
        id: "u1",
        email: "sv@example.com",
        fullName: "Sinh Vien",
        role: "STUDENT",
        mustChangePassword: false,
      })?.mustChangePassword,
    ).toBe(false);

    const legacy = toCurrentUser({
      sub: "u1",
      email: "sv@example.com",
      role: "STUDENT",
    });
    expect(legacy).toMatchObject({
      id: "u1",
      email: "sv@example.com",
      fullName: "sv@example.com",
      role: "STUDENT",
      studentCode: null,
      mustChangePassword: false,
    });
  });
});

describe("requireUser — server guard", () => {
  beforeEach(() => {
    mockCookiesGet.mockReset();
    mockRedirect.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects to /change-password?first=1 before role check when mustChangePassword is true", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });

    for (const role of ["ADMIN", "TEACHER", "STUDENT"] as const) {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              sub: `u-${role}`,
              email: `${role.toLowerCase()}@example.com`,
              role,
              mustChangePassword: true,
            }),
            { status: 200 },
          ),
        ),
      );

      // Even when audience mismatches role (e.g. STUDENT on admin), mustChangePassword redirects first
      await expect(requireUser(role === "STUDENT" ? "admin" : "student")).rejects.toThrow(
        "NEXT_REDIRECT:/change-password?first=1",
      );
      expect(mockRedirect).toHaveBeenLastCalledWith("/change-password?first=1");
    }
  });

  it("returns user normally when mustChangePassword is false and role matches audience", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            sub: "u-teacher",
            email: "gv@example.com",
            role: "TEACHER",
            mustChangePassword: false,
          }),
          { status: 200 },
        ),
      ),
    );

    const user = await requireUser("staff");
    expect(user).toMatchObject({
      id: "u-teacher",
      email: "gv@example.com",
      role: "TEACHER",
      mustChangePassword: false,
    });
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects to /login when token cookie is absent", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue(undefined);

    await expect(requireUser("student")).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });

  it("redirects to /api/auth/session-expired when cookie exists but /auth/me returns 401", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue({ value: "revoked-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    await expect(requireUser("student")).rejects.toThrow("NEXT_REDIRECT:/api/auth/session-expired");
    expect(mockRedirect).toHaveBeenCalledWith("/api/auth/session-expired");
  });

  it("throws availability error instead of redirecting when /auth/me returns 500", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

    await expect(requireUser("student")).rejects.toThrow(
      "Không thể kết nối máy chủ xác thực. Vui lòng thử lại.",
    );
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects ADMIN/TEACHER to /403 when accessing student audience (AUTH_014)", async () => {
    const { requireUser } = await import("@/lib/auth/session");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            sub: "u-admin",
            email: "admin@example.com",
            role: "ADMIN",
            mustChangePassword: false,
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(requireUser("student")).rejects.toThrow("NEXT_REDIRECT:/403");
    expect(mockRedirect).toHaveBeenCalledWith("/403");
  });
});

describe("RootRedirectPage", () => {
  beforeEach(() => {
    mockCookiesGet.mockReset();
    mockRedirect.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects to /change-password?first=1 when mustChangePassword is true", async () => {
    const { default: RootRedirectPage } = await import("@/app/page");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });

    for (const role of ["ADMIN", "TEACHER", "STUDENT"] as const) {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              sub: `u-${role}`,
              email: `${role.toLowerCase()}@example.com`,
              role,
              mustChangePassword: true,
            }),
            { status: 200 },
          ),
        ),
      );

      await expect(RootRedirectPage()).rejects.toThrow("NEXT_REDIRECT:/change-password?first=1");
      expect(mockRedirect).toHaveBeenLastCalledWith("/change-password?first=1");
    }
  });

  it("redirects to homeFor(role) when mustChangePassword is false", async () => {
    const { default: RootRedirectPage } = await import("@/app/page");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });

    for (const role of ["ADMIN", "TEACHER", "STUDENT"] as const) {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              sub: `u-${role}`,
              email: `${role.toLowerCase()}@example.com`,
              role,
              mustChangePassword: false,
            }),
            { status: 200 },
          ),
        ),
      );

      const expectedHome = homeFor(role);
      await expect(RootRedirectPage()).rejects.toThrow(`NEXT_REDIRECT:${expectedHome}`);
      expect(mockRedirect).toHaveBeenLastCalledWith(expectedHome);
    }
  });

  it("redirects to /login when user is unauthenticated", async () => {
    const { default: RootRedirectPage } = await import("@/app/page");
    mockCookiesGet.mockReturnValue(undefined);

    await expect(RootRedirectPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });

  it("redirects to /api/auth/session-expired when cookie is present but /auth/me returns 401", async () => {
    const { default: RootRedirectPage } = await import("@/app/page");
    mockCookiesGet.mockReturnValue({ value: "revoked-token" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    await expect(RootRedirectPage()).rejects.toThrow("NEXT_REDIRECT:/api/auth/session-expired");
    expect(mockRedirect).toHaveBeenCalledWith("/api/auth/session-expired");
  });

  it("throws availability error on 503/network error in RootRedirectPage", async () => {
    const { default: RootRedirectPage } = await import("@/app/page");
    mockCookiesGet.mockReturnValue({ value: "valid-token" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    await expect(RootRedirectPage()).rejects.toThrow(
      "Không thể kết nối máy chủ xác thực. Vui lòng thử lại.",
    );
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});

describe("GET /api/auth/session-expired", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects to /login?reason=expired when cookie is missing", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    const res = await GET(new NextRequest("http://localhost/api/auth/session-expired"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login?reason=expired");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps cookie and redirects home when /auth/me returns 200 (CSRF protection)", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ sub: "u1", email: "sv@example.com", role: "STUDENT" }), {
          status: 200,
        }),
      ),
    );
    const res = await GET(
      new NextRequest("http://localhost/api/auth/session-expired", {
        headers: { cookie: "apt_token=valid-tok" },
      }),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/student/dashboard");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("deletes apt_token cookie and redirects to /login?reason=expired on 401", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    const res = await GET(
      new NextRequest("http://localhost/api/auth/session-expired", {
        headers: { cookie: "apt_token=revoked-tok" },
      }),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login?reason=expired");
    expect(res.headers.get("set-cookie")).toContain("apt_token=;");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("emits relative Location when standalone server sees internal HOSTNAME=0.0.0.0 behind proxy", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    const res = await GET(
      new NextRequest("https://0.0.0.0:3000/api/auth/session-expired", {
        headers: {
          cookie: "apt_token=revoked-tok",
          "x-forwarded-host": "staging.adaptiveplacementtest.id.vn",
        },
      }),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login?reason=expired");
    expect(res.headers.get("location")).not.toContain("0.0.0.0");
    expect(res.headers.get("set-cookie")).toContain("apt_token=;");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("ignores spoofed x-forwarded-host and always returns a relative Location (no open redirect)", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    const res = await GET(
      new NextRequest("https://0.0.0.0:3000/api/auth/session-expired", {
        headers: {
          cookie: "apt_token=revoked-tok",
          "x-forwarded-host": "evil.example",
        },
      }),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login?reason=expired");
    expect(res.headers.get("location")).not.toContain("evil.example");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("emits relative home Location for valid token when server sees internal HOSTNAME=0.0.0.0", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ sub: "u1", email: "sv@example.com", role: "STUDENT" }), {
          status: 200,
        }),
      ),
    );

    const res = await GET(
      new NextRequest("https://0.0.0.0:3000/api/auth/session-expired", {
        headers: {
          cookie: "apt_token=valid-tok",
          "x-forwarded-host": "staging.adaptiveplacementtest.id.vn",
        },
      }),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/student/dashboard");
    expect(res.headers.get("location")).not.toContain("0.0.0.0");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps cookie and returns 503 when /auth/me returns 500 or fails", async () => {
    const { GET } = await import("@/app/api/auth/session-expired/route");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

    const res = await GET(
      new NextRequest("http://localhost/api/auth/session-expired", {
        headers: { cookie: "apt_token=valid-tok" },
      }),
    );

    expect(res.status).toBe(503);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(await res.json()).toMatchObject({ code: "NETWORK" });
  });
});
