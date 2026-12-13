import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExamIntro } from "@/features/exam/exam-intro";
import * as endpoints from "@/lib/api/endpoints";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

describe("S03 - ExamIntro Component", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.spyOn(endpoints, "getExamRoundDetail").mockResolvedValue({
      id: "round-cat-01",
      title: "Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026",
      opensAt: "2026-11-11T08:00:00Z",
      closesAt: "2026-11-11T12:00:00Z",
      durationMinutes: 45,
      status: "OPEN",
      effectiveStatus: "OPEN",
    });
  });

  it("hiển thị đầy đủ thông tin kỳ thi và 6 lưu ý quan trọng trước khi làm bài", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026")).toBeInTheDocument();
    });

    // 6 lưu ý quan trọng
    expect(screen.getByText("1. Tính giờ làm bài")).toBeInTheDocument();
    expect(screen.getByText("2. Giờ đóng kỳ thi")).toBeInTheDocument();
    expect(screen.getByText("3. Đề thi thích ứng")).toBeInTheDocument();
    expect(screen.getByText("4. Không thể quay lại")).toBeInTheDocument();
    expect(screen.getByText("5. Bảo mật kết quả")).toBeInTheDocument();
    expect(screen.getByText("6. Kết thúc sớm")).toBeInTheDocument();

    expect(screen.getByTestId("confirm-start")).toBeInTheDocument();
    expect(screen.getByTestId("intro-back")).toBeInTheDocument();
  });

  it("hiển thị ngưỡng dừng SE < 0.45 nhất quán trên thông tin kỳ thi và mục Kết thúc sớm (Issue #24)", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Tối đa 25 câu hỏi \(Dừng khi SE < 0\.45\)/)).toBeInTheDocument();
    });

    expect(
      screen.getByText(
        /Bài thi có thể dừng sớm \(từ câu 8\) khi đạt độ tin cậy chuẩn \(SE < 0\.45\)\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SE < 0\.35/)).not.toBeInTheDocument();
  });

  it("gọi startSession khi nhấn nút xác nhận bắt đầu làm bài", async () => {
    const startSpy = vi
      .spyOn(endpoints, "startSession")
      .mockResolvedValue({ sessionId: "sess-created-999" });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("confirm-start"));

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith("round-cat-01");
    });
  });

  it("vô hiệu hóa nút bắt đầu khi kỳ thi chưa mở hoặc đã đóng", async () => {
    vi.spyOn(endpoints, "getExamRoundDetail").mockResolvedValue({
      id: "round-cat-01",
      title: "Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026",
      opensAt: "2026-11-11T08:00:00Z",
      closesAt: "2026-11-11T12:00:00Z",
      durationMinutes: 45,
      status: "SCHEDULED",
      effectiveStatus: "SCHEDULED",
    });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeDisabled();
    });
    expect(screen.getByTestId("start-blocked-reason")).toHaveTextContent("Kỳ thi chưa mở");
    unmount();

    vi.spyOn(endpoints, "getExamRoundDetail").mockResolvedValue({
      id: "round-cat-01",
      title: "Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026",
      opensAt: "2026-11-11T08:00:00Z",
      closesAt: "2026-11-11T12:00:00Z",
      durationMinutes: 45,
      status: "CLOSED",
      effectiveStatus: "CLOSED",
    });

    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeDisabled();
    });
    expect(screen.getByTestId("start-blocked-reason")).toHaveTextContent("Kỳ thi đã đóng");
  });

  it("vô hiệu hóa nút bắt đầu khi đang có phiên dở hoặc kỳ thi đã hoàn thành", async () => {
    vi.spyOn(endpoints, "getExamRoundDetail").mockResolvedValue({
      id: "round-cat-01",
      title: "Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026",
      opensAt: "2026-11-11T08:00:00Z",
      closesAt: "2026-11-11T12:00:00Z",
      durationMinutes: 45,
      status: "OPEN",
      effectiveStatus: "OPEN",
      sessionStatus: "IN_PROGRESS",
    });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeDisabled();
    });
    expect(screen.getByTestId("start-blocked-reason")).toHaveTextContent("bài thi dở dang");
    unmount();

    vi.spyOn(endpoints, "getExamRoundDetail").mockResolvedValue({
      id: "round-cat-01",
      title: "Kỳ thi xếp lớp tiếng Anh học kỳ 1 năm 2026",
      opensAt: "2026-11-11T08:00:00Z",
      closesAt: "2026-11-11T12:00:00Z",
      durationMinutes: 45,
      status: "OPEN",
      effectiveStatus: "OPEN",
      sessionStatus: "COMPLETED",
    });

    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeDisabled();
    });
    expect(screen.getByTestId("start-blocked-reason")).toHaveTextContent(
      "đã hoàn thành bài thi của kỳ này",
    );
  });

  it("chặn hiển thị nút disable 'Hủy bài cũ và bắt đầu lại' (O4) khi đang có phiên dở", async () => {
    vi.spyOn(endpoints, "startSession").mockRejectedValue(
      new (await import("@/lib/api/errors")).ApiError(409, "SESSION_IN_PROGRESS", "In progress", {
        sessionId: "sess-in-progress-1",
      }),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <ExamIntro roundId="round-cat-01" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("confirm-start")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("confirm-start"));

    await waitFor(() => {
      expect(screen.getByText("Tiếp tục bài thi")).toBeInTheDocument();
    });
    expect(screen.queryByText(/Hủy bài cũ và bắt đầu lại/i)).not.toBeInTheDocument();
  });
});
