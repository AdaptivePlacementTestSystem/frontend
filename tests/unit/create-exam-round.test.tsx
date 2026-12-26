import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateExamRoundView } from "@/features/admin-exam-rounds/create-exam-round-view";

const { createExamRound, push, toastSuccess, toastError } = vi.hoisted(() => ({
  createExamRound: vi.fn(),
  push: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/features/admin-exam-rounds/api", () => ({
  createExamRound: (...args: unknown[]) => createExamRound(...args),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: toastError } }));

describe("CreateExamRoundView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createExamRound.mockResolvedValue({ id: "round-new-1", status: "DRAFT" });
  });

  it("ADM_010: Lưu bản nháp hiển thị toast và chuyển thẳng sang trang chi tiết kỳ thi", async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <CreateExamRoundView />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByTestId("round-name"), {
      target: { value: "Kỳ thi Xếp lớp K2026" },
    });
    fireEvent.change(screen.getByTestId("round-opens"), {
      target: { value: "2030-05-01T08:00" },
    });
    fireEvent.change(screen.getByTestId("round-closes"), {
      target: { value: "2030-05-01T10:00" },
    });
    fireEvent.click(screen.getByTestId("save-round"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/exam-rounds/round-new-1"));
    expect(toastSuccess).toHaveBeenCalledWith("Đã tạo bản nháp kỳ thi.");
  });
});
