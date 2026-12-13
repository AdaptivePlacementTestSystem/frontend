import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentHeader } from "@/components/layout/student-header";
import type { CurrentUser } from "@/lib/api/types";

const nav = vi.hoisted(() => ({ pathname: "/student/dashboard" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const student: CurrentUser = {
  id: "u-st1",
  email: "student1@example.test",
  fullName: "Nguyễn Minh Anh",
  role: "STUDENT",
  studentCode: "SV20260012",
};

function renderHeader() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StudentHeader user={student} />
    </QueryClientProvider>,
  );
}

describe("StudentHeader (L-STUDENT)", () => {
  beforeEach(() => {
    nav.pathname = "/student/dashboard";
  });

  it("hiển thị đúng 2 tab Trang chủ & Lịch sử bài thi và đánh dấu tab đang active", () => {
    renderHeader();
    const homeLinks = screen.getAllByRole("link", { name: "Trang chủ" });
    const historyLinks = screen.getAllByRole("link", { name: "Lịch sử bài thi" });

    expect(homeLinks[0]).toHaveAttribute("href", "/student/dashboard");
    expect(homeLinks[0]).toHaveAttribute("aria-current", "page");
    expect(historyLinks[0]).toHaveAttribute("href", "/student/history");
    expect(historyLinks[0]).not.toHaveAttribute("aria-current");
  });

  it("chuyển active sang Lịch sử bài thi khi ở /student/history", () => {
    nav.pathname = "/student/history";
    renderHeader();
    const historyLinks = screen.getAllByRole("link", { name: "Lịch sử bài thi" });
    expect(historyLinks[0]).toHaveAttribute("aria-current", "page");
  });

  it("mở menu avatar hiển thị Đổi mật khẩu và Đăng xuất", () => {
    renderHeader();
    expect(screen.getByTestId("user-name")).toHaveTextContent("Nguyễn Minh Anh");
    fireEvent.click(screen.getByTestId("student-user-menu"));

    expect(screen.getByTestId("student-change-password")).toHaveTextContent("Đổi mật khẩu");
    expect(screen.getByTestId("logout")).toHaveTextContent("Đăng xuất");
  });
});
