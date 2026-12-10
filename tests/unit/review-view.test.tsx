import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReviewView } from "@/features/result/review-view";
import * as endpoints from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";

describe("S06 - ReviewView Component", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  it("hiển thị danh sách câu hỏi, đánh dấu 'Bạn đã chọn' và 'Đáp án đúng', cùng giải thích AI", async () => {
    vi.spyOn(endpoints, "getReview").mockResolvedValue([
      {
        order: 1,
        content: "She had a significant _______ on the team.",
        options: {
          A: "impact",
          B: "affect",
          C: "effecting",
          D: "resulted",
        },
        chosen: "B",
        correct: "A",
        isCorrect: false,
        skill: "VOCABULARY",
        explanation: {
          v: 1,
          general: "Cụm từ cố định 'have an impact on' nghĩa là có tác động đến.",
          options: {
            A: "Đáp án đúng theo ngữ cảnh.",
            B: "Affect là động từ, không đứng sau tính từ significant.",
          },
        },
      },
    ]);

    render(
      <QueryClientProvider client={queryClient}>
        <ReviewView sessionId="sess-rev-1" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("review-list")).toBeInTheDocument();
    });

    expect(screen.getByTestId("review-item-1")).toBeInTheDocument();
    expect(screen.getByTestId("chosen-mark")).toHaveTextContent("Bạn đã chọn");
    expect(screen.getByTestId("correct-mark")).toHaveTextContent("Đáp án đúng");
    expect(screen.getByTestId("explanation-general")).toHaveTextContent("have an impact on");
  });

  it("hiển thị empty state ngữ cảnh khi bộ lọc không có câu nào (100% đúng + tab 'Chỉ câu sai')", async () => {
    vi.spyOn(endpoints, "getReview").mockResolvedValue([
      {
        order: 1,
        content: "All correct question",
        options: { A: "optA", B: "optB", C: "optC", D: "optD" },
        chosen: "C",
        correct: "C",
        isCorrect: true,
        skill: "GRAMMAR",
        explanation: null,
      },
    ]);

    render(
      <QueryClientProvider client={queryClient}>
        <ReviewView sessionId="sess-all-correct" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("review-list")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Chỉ câu sai \(0\)/i }));

    expect(screen.getByTestId("review-empty-filter")).toHaveTextContent(
      "Bạn không có câu sai nào trong bài thi này.",
    );
    expect(screen.queryByTestId("review-item-1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("review-list")).not.toBeInTheDocument();

    // Tab Từ vựng khi không có câu từ vựng nào -> thông báo chung
    fireEvent.click(screen.getByRole("button", { name: /Từ vựng \(0\)/i }));
    expect(screen.getByTestId("review-empty-filter")).toHaveTextContent(
      "Không có câu hỏi nào khớp bộ lọc này.",
    );
  });

  it("hiển thị thông báo khi tính năng xem lại bị khóa (REVIEW_DISABLED)", async () => {
    vi.spyOn(endpoints, "getReview").mockRejectedValue(
      new ApiError(403, "REVIEW_DISABLED", "Xem lại đáp án đang tạm đóng"),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <ReviewView sessionId="sess-rev-disabled" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("review-disabled")).toBeInTheDocument();
    });
  });

  it("hoạt động trọn vẹn ở chế độ standalone: nút quay lại kết quả, 4 tab lọc, và fallback khi thiếu giải thích (Issue #25)", async () => {
    vi.spyOn(endpoints, "getReview").mockResolvedValue([
      {
        order: 1,
        content: "Vocab wrong question",
        options: { A: "optA", B: "optB", C: "optC", D: "optD" },
        chosen: "B",
        correct: "A",
        isCorrect: false,
        skill: "VOCABULARY",
        explanation: { v: 1, general: "Giải thích từ vựng", options: {} },
      },
      {
        order: 2,
        content: "Grammar correct without explanation",
        options: { A: "optA", B: "optB", C: "optC", D: "optD" },
        chosen: "C",
        correct: "C",
        isCorrect: true,
        skill: "GRAMMAR",
        explanation: null,
      },
    ]);

    render(
      <QueryClientProvider client={queryClient}>
        <ReviewView sessionId="sess-standalone-42" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("review-list")).toBeInTheDocument();
    });

    // Nút quay lại kết quả trỏ về /student/results/[sessionId]
    const backLinks = screen.getAllByRole("link", { name: /Quay lại kết quả/i });
    expect(backLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of backLinks) {
      expect(link).toHaveAttribute("href", "/student/results/sess-standalone-42");
    }

    // Kiểm tra 4 tab lọc
    const filterBar = screen.getByTestId("review-filter");
    expect(filterBar).toHaveTextContent("Tất cả (2)");
    expect(filterBar).toHaveTextContent("Chỉ câu sai (1)");
    expect(filterBar).toHaveTextContent("Từ vựng (1)");
    expect(filterBar).toHaveTextContent("Ngữ pháp (1)");

    // Lọc Ngữ pháp -> chỉ còn item 2, và hiển thị fallback khi thiếu giải thích
    fireEvent.click(screen.getByRole("button", { name: /Ngữ pháp \(1\)/i }));
    expect(screen.queryByTestId("review-item-1")).not.toBeInTheDocument();
    expect(screen.getByTestId("review-item-2")).toBeInTheDocument();
    // Mở accordion câu 2 nếu đang đóng để kiểm tra fallback và màu nhãn 'Bạn đã chọn' khi trả lời đúng
    if (!screen.queryByTestId("no-explanation-2")) {
      fireEvent.click(screen.getByText("Grammar correct without explanation"));
    }
    expect(screen.getByTestId("chosen-mark")).toHaveClass("text-primary");
    expect(screen.getByTestId("chosen-mark")).not.toHaveClass("text-error");
    expect(screen.getByTestId("no-explanation-2")).toHaveTextContent(
      "Câu này chưa có giải thích chi tiết từ hệ thống.",
    );

    // Lọc Chỉ câu sai -> chỉ còn item 1
    fireEvent.click(screen.getByRole("button", { name: /Chỉ câu sai \(1\)/i }));
    expect(screen.getByTestId("review-item-1")).toBeInTheDocument();
    expect(screen.queryByTestId("review-item-2")).not.toBeInTheDocument();

    // Lọc Từ vựng -> chỉ còn item 1
    fireEvent.click(screen.getByRole("button", { name: /Từ vựng \(1\)/i }));
    expect(screen.getByTestId("review-item-1")).toBeInTheDocument();
    expect(screen.queryByTestId("review-item-2")).not.toBeInTheDocument();

    // Lọc Tất cả -> hiển thị cả 2
    fireEvent.click(screen.getByRole("button", { name: /Tất cả \(2\)/i }));
    expect(screen.getByTestId("review-item-1")).toBeInTheDocument();
    expect(screen.getByTestId("review-item-2")).toBeInTheDocument();
  });
});
