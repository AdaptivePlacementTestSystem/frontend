import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExamRunner } from "@/features/exam/exam-runner";
import * as endpoints from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
}));

describe("S04 - ExamRunner Component", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
    mockReplace.mockReset();

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.spyOn(endpoints, "getNextItem").mockResolvedValue({
      kind: "item",
      session: {
        id: "sess-cat-1",
        itemCount: 3,
        maxItems: 25,
        expiresAt: new Date(Date.now() + 1800_000).toISOString(),
        serverTime: new Date().toISOString(),
      },
      item: {
        id: "item-vocab-1",
        content: "She had a significant _______ on the team.",
        options: {
          A: "impact",
          B: "affect",
          C: "effecting",
          D: "resulted",
        },
        skill: "VOCABULARY",
      },
    });
  });

  it("hiển thị số câu, chip kỹ năng, đồng hồ và nội dung câu hỏi", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("question-index")).toHaveTextContent("Câu 4");
    });

    expect(screen.getByTestId("question-skill")).toHaveTextContent("Từ vựng");
    expect(screen.getByTestId("timer")).toBeInTheDocument();
    expect(screen.getByTestId("question-content")).toHaveTextContent(
      "She had a significant _______ on the team.",
    );

    expect(screen.getByTestId("option-A")).toBeInTheDocument();
    expect(screen.getByTestId("option-B")).toBeInTheDocument();
    expect(screen.getByTestId("option-C")).toBeInTheDocument();
    expect(screen.getByTestId("option-D")).toBeInTheDocument();
  });

  it("nút nộp đáp án bị vô hiệu khi chưa chọn, và bật lên khi đã chọn đáp án", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("submit-answer")).toBeInTheDocument();
    });

    const submitBtn = screen.getByTestId("submit-answer");
    expect(submitBtn).toBeDisabled();

    // Chọn phương án A
    fireEvent.click(screen.getByTestId("option-A"));

    expect(submitBtn).toBeEnabled();
  });

  it("gửi đáp án đúng định dạng khi bấm nộp bài", async () => {
    const submitSpy = vi.spyOn(endpoints, "submitResponse").mockResolvedValue({
      accepted: true,
      shouldStop: false,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("option-B")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("option-B"));
    fireEvent.click(screen.getByTestId("submit-answer"));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        "sess-cat-1",
        expect.objectContaining({
          itemId: "item-vocab-1",
          response: "B",
        }),
      );
    });
  });

  it("chuyển về dashboard khi submitResponse trả sessionStatus ABANDONED", async () => {
    vi.spyOn(endpoints, "submitResponse").mockResolvedValue({
      accepted: true,
      shouldStop: true,
      stoppingReason: "TIMEOUT",
      sessionStatus: "ABANDONED",
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("option-A")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("option-A"));
    fireEvent.click(screen.getByTestId("submit-answer"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/dashboard");
    });
    expect(mockReplace).not.toHaveBeenCalledWith("/student/results/sess-cat-1");
  });

  it("chuyển đến trang kết quả khi submitResponse trả sessionStatus COMPLETED", async () => {
    vi.spyOn(endpoints, "submitResponse").mockResolvedValue({
      accepted: true,
      shouldStop: true,
      stoppingReason: "TIMEOUT",
      sessionStatus: "COMPLETED",
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("option-A")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("option-A"));
    fireEvent.click(screen.getByTestId("submit-answer"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/results/sess-cat-1");
    });
  });

  it("chuyển về dashboard khi getNextItem trả finished với sessionStatus ABANDONED", async () => {
    const warnSpy = vi.spyOn(toast, "warning");
    vi.spyOn(endpoints, "getNextItem").mockResolvedValue({
      kind: "finished",
      reason: "TIMEOUT",
      sessionId: "sess-cat-1",
      sessionStatus: "ABANDONED",
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/dashboard");
    });
    expect(mockReplace).not.toHaveBeenCalledWith("/student/results/sess-cat-1");
    expect(
      screen.getByText(
        "Bài thi đã kết thúc do hết giờ khi chưa đủ 8 câu. Đang chuyển về trang chủ...",
      ),
    ).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalledWith(expect.any(String), { id: "exam-abandoned" });
  });

  it("chuyển về dashboard khi submitResponse lỗi SESSION_EXPIRED với itemCount < 8", async () => {
    const warnSpy = vi.spyOn(toast, "warning");
    vi.spyOn(endpoints, "submitResponse").mockRejectedValue(
      new ApiError(400, "SESSION_EXPIRED", "Phiên thi đã hết hạn."),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("option-A")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("option-A"));
    fireEvent.click(screen.getByTestId("submit-answer"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/dashboard");
    });
    expect(mockReplace).not.toHaveBeenCalledWith("/student/results/sess-cat-1");
    expect(warnSpy).toHaveBeenCalledWith(expect.any(String), { id: "exam-abandoned" });
  });

  it("chuyển đến trang kết quả khi submitResponse lỗi SESSION_EXPIRED với itemCount >= 8", async () => {
    vi.spyOn(endpoints, "getNextItem").mockResolvedValue({
      kind: "item",
      session: {
        id: "sess-cat-1",
        itemCount: 8,
        maxItems: 25,
        expiresAt: new Date(Date.now() + 1800_000).toISOString(),
        serverTime: new Date().toISOString(),
      },
      item: {
        id: "item-vocab-1",
        content: "She had a significant _______ on the team.",
        options: { A: "impact", B: "affect", C: "effecting", D: "resulted" },
        skill: "VOCABULARY",
      },
    });
    vi.spyOn(endpoints, "submitResponse").mockRejectedValue(
      new ApiError(400, "SESSION_EXPIRED", "Phiên thi đã hết hạn."),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("option-A")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("option-A"));
    fireEvent.click(screen.getByTestId("submit-answer"));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/results/sess-cat-1");
    });
    expect(mockReplace).not.toHaveBeenCalledWith("/student/dashboard");
  });

  it("chuyển về dashboard khi đồng hồ hết giờ với itemCount < 8", async () => {
    const now = new Date().toISOString();
    vi.spyOn(endpoints, "getNextItem").mockResolvedValue({
      kind: "item",
      session: {
        id: "sess-cat-1",
        itemCount: 3,
        maxItems: 25,
        expiresAt: now,
        serverTime: now,
      },
      item: {
        id: "item-vocab-1",
        content: "She had a significant _______ on the team.",
        options: { A: "impact", B: "affect", C: "effecting", D: "resulted" },
        skill: "VOCABULARY",
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/dashboard");
    });
  });

  it("chuyển đến trang kết quả khi đồng hồ hết giờ với itemCount >= 8", async () => {
    const now = new Date().toISOString();
    vi.spyOn(endpoints, "getNextItem").mockResolvedValue({
      kind: "item",
      session: {
        id: "sess-cat-1",
        itemCount: 8,
        maxItems: 25,
        expiresAt: now,
        serverTime: now,
      },
      item: {
        id: "item-vocab-1",
        content: "She had a significant _______ on the team.",
        options: { A: "impact", B: "affect", C: "effecting", D: "resulted" },
        skill: "VOCABULARY",
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ExamRunner sessionId="sess-cat-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/student/results/sess-cat-1");
    });
  });
});
