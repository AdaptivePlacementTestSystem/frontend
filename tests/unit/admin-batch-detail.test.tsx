import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BatchDetailView } from "@/features/admin-item-batches/batch-detail";

const useQueryMock = vi.fn();
const apiRequestMock = vi.fn();
const refetchMock = vi.fn();

vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: unknown) => useQueryMock(opts),
}));

vi.mock("@/lib/api/client", () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

function mockBatch(status: string, extraBatch: Record<string, unknown> = {}) {
  useQueryMock.mockReturnValue({
    isLoading: false,
    error: null,
    refetch: refetchMock,
    data: {
      batch: {
        id: "batch-1",
        name: "Lô thử",
        source: "AI_GENERATED",
        status,
        skill: "GRAMMAR",
        cefrTarget: "B1",
        requestedCount: 2,
        ...extraBatch,
      },
      items: [
        {
          id: "item-1",
          content: "A sample question",
          status: "FIRST_APPROVED",
          reviewer: { fullName: "Giảng viên A" },
          confirmer: null,
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      statusCounts: [{ status: "FIRST_APPROVED", count: 1 }],
    },
  });
}

describe("BatchDetailView", () => {
  beforeEach(() => {
    useQueryMock.mockReset();
    apiRequestMock.mockReset();
    refetchMock.mockReset();
    refetchMock.mockResolvedValue(undefined);
    mockBatch("IN_REVIEW");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiển thị dữ liệu lô và không kích hoạt thao tác chưa hoàn thành", () => {
    render(<BatchDetailView batchId="batch-1" />);
    expect(screen.getByRole("heading", { name: "Lô thử" })).toBeInTheDocument();
    expect(screen.getByText("A sample question")).toBeInTheDocument();
    expect(screen.getByText("Giảng viên A")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Giao việc" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kiểm tra cuối" })).not.toBeInTheDocument();
  });

  it("ADM-H1: truyền timeoutMs 110_000 khi bấm Kiểm tra cuối và Thử kiểm tra lại", async () => {
    apiRequestMock.mockResolvedValue({ ok: true });
    mockBatch("READY_TO_FINALIZE");
    const { unmount } = render(<BatchDetailView batchId="batch-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra cuối" }));
    await waitFor(() => {
      expect(apiRequestMock).toHaveBeenCalledWith("/item-batches/batch-1/final-check", {
        method: "POST",
        body: undefined,
        timeoutMs: 110_000,
      });
    });

    unmount();
    apiRequestMock.mockReset();
    apiRequestMock.mockResolvedValue({ ok: true });
    mockBatch("CHECKING", { jobs: [] });
    render(<BatchDetailView batchId="batch-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Thử kiểm tra lại" }));
    await waitFor(() => {
      expect(apiRequestMock).toHaveBeenCalledWith("/item-batches/batch-1/retry-checks", {
        method: "POST",
        body: undefined,
        timeoutMs: 110_000,
      });
    });
  });

  it("ADM-L3: modal Hủy câu chờ duyệt giữ mở và giữ nguyên lý do khi API lỗi", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    apiRequestMock.mockRejectedValueOnce(new Error("Lỗi máy chủ khi hủy"));

    render(<BatchDetailView batchId="batch-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Hủy câu chờ duyệt" }));

    const textarea = screen.getByLabelText("Lý do hủy");
    fireEvent.change(textarea, { target: { value: "Trùng đề thi khác" } });

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hủy câu chờ duyệt" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Lỗi máy chủ khi hủy");
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Lý do hủy")).toHaveValue("Trùng đề thi khác");
  });

  it("ADM-L3: modal Hủy câu chờ duyệt đóng và xóa lý do khi API thành công", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    apiRequestMock.mockResolvedValueOnce({ cancelled: 1 });

    render(<BatchDetailView batchId="batch-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Hủy câu chờ duyệt" }));

    fireEvent.change(screen.getByLabelText("Lý do hủy"), {
      target: { value: "Không còn phù hợp" },
    });

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hủy câu chờ duyệt" }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(apiRequestMock).toHaveBeenCalledWith("/item-batches/batch-1/cancel-pending", {
      method: "POST",
      body: { reason: "Không còn phù hợp" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Hủy câu chờ duyệt" }));
    expect(screen.getByLabelText("Lý do hủy")).toHaveValue("");
  });
});
