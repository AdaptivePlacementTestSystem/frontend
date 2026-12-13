import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TeacherSidebar } from "@/components/layout/teacher-sidebar";
import type { CurrentUser } from "@/lib/api/types";

const getTeacherReviewTasks = vi.fn();
vi.mock("@/lib/api/endpoints", () => ({
  getTeacherReviewTasks: (...args: unknown[]) => getTeacherReviewTasks(...args),
}));

const nav = vi.hoisted(() => ({ pathname: "/teacher/tasks/reviews" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const teacher: CurrentUser = {
  id: "u-t1",
  email: "teacher.demo@example.test",
  fullName: "ThS. Hoàng Nam",
  role: "TEACHER",
  studentCode: null,
};

function renderSidebar(user: CurrentUser = teacher) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TeacherSidebar user={user} />
    </QueryClientProvider>,
  );
}

describe("TeacherSidebar (L-SIDEBAR)", () => {
  beforeEach(() => {
    nav.pathname = "/teacher/tasks/reviews";
    getTeacherReviewTasks.mockReset();
    getTeacherReviewTasks.mockResolvedValue({
      batches: [],
      stats: { pendingReviews: 3, pendingConfirms: 2 },
    });
  });

  it("hiển thị đủ 4 mục Giảng viên theo quyết định 18/10 và badge tổng việc chờ", async () => {
    renderSidebar();
    const links = within(screen.getByRole("navigation")).getAllByRole("link");

    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/teacher/tasks/reviews",
      "/teacher/items",
      "/teacher/reports",
      "/teacher/students",
    ]);

    expect(await screen.findByTestId("tasks-badge")).toHaveTextContent("5");
  });

  it("tô sáng mục Hộp việc trên cả /teacher/tasks/reviews và /teacher/tasks/confirms", () => {
    nav.pathname = "/teacher/tasks/confirms/batch-1";
    renderSidebar();
    const inboxLink = screen.getByRole("link", { name: /Hộp việc/ });
    expect(inboxLink).toHaveAttribute("aria-current", "page");
  });

  it("hiển thị tên giảng viên, nút Đổi MK và nút Đăng xuất", () => {
    renderSidebar();
    expect(screen.getByTestId("user-name")).toHaveTextContent("ThS. Hoàng Nam");
    expect(screen.getByTestId("teacher-change-password")).toBeInTheDocument();
    expect(screen.getByTestId("logout")).toBeInTheDocument();
  });
});
