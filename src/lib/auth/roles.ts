export const TOKEN_COOKIE = "apt_token";

/** Trang đích sau đăng nhập (file mô tả màn hình, Mục 3). */
export function homeFor(role: string | undefined | null): string {
  if (role === "ADMIN") return "/admin/dashboard"; // S36 là trang chủ Admin (R-5 đã chốt 14/11/2026)
  if (role === "TEACHER") return "/teacher/items";
  if (role === "STUDENT") return "/student/dashboard";
  return "/";
}

export function isStaff(role: string | undefined | null): boolean {
  return role === "TEACHER" || role === "ADMIN";
}

const STUDENT_PREFIXES = ["/student", "/exam"];

/** Trang xác thực công khai (S01, S17, S18): vào được khi chưa đăng nhập. */
const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password"];

export type RouteVerdict = "allow" | "login" | "forbidden" | "redirect-home";

/**
 * Quyết định điều hướng theo đường dẫn + vai trò. Chỉ để UX đúng — KHÔNG phải lớp bảo mật
 * (backend mới kiểm quyền thật).
 */
export function routeVerdict(pathname: string, role: string | null | undefined): RouteVerdict {
  const isLogin = pathname === "/login";
  if (!role) return PUBLIC_PATHS.includes(pathname) ? "allow" : "login";
  if (isLogin) return "redirect-home";
  const teacherTasksArea = pathname === "/teacher/tasks" || pathname.startsWith("/teacher/tasks/");
  const staffArea = pathname === "/teacher" || pathname.startsWith("/teacher/");
  const adminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const studentArea = STUDENT_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (adminArea && role !== "ADMIN") return "forbidden"; // Admin-only (DC-18); GV không vào /admin
  if (teacherTasksArea && role !== "TEACHER") return "forbidden"; // Hộp việc duyệt A/B chỉ dành cho GV
  if (staffArea && !isStaff(role)) return "forbidden";
  if (pathname === "/" && isStaff(role)) return "redirect-home";
  if (studentArea && isStaff(role)) return "forbidden"; // Khu SV chỉ dành cho SV (AUTH_014)
  return "allow";
}
