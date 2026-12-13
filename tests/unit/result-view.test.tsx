import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ResultView } from "@/features/result/result-view";
import * as endpoints from "@/lib/api/endpoints";

describe("S05 - ResultView Component", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  it("render nút 'Xem giải thích chi tiết đáp án' là Link điều hướng sang /student/results/[sessionId]/review thay vì mở Dialog (Issue #25)", async () => {
    vi.spyOn(endpoints, "getResult").mockResolvedValue({
      sessionId: "sess-view-99",
      completedAt: "2026-11-11T09:30:00Z",
      cefrLevel: "B1",
      cefrConfidence: "HIGH",
      boundaryEffect: false,
      ability: {
        theta: 0.25,
        standardError: 0.41,
        ci95: [-0.55, 1.05],
      },
      skillProfiles: [
        { skill: "VOCABULARY", itemsAdministered: 10, correctCount: 7 },
        { skill: "GRAMMAR", itemsAdministered: 10, correctCount: 6 },
      ],
      errorPatterns: [],
      aiRecommendations: [],
      meta: {
        itemsAdministered: 20,
        durationSeconds: 900,
        stoppingReason: "SE_THRESHOLD",
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ResultView sessionId="sess-view-99" />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("result-card")).toBeInTheDocument();
    });

    const reviewLink = screen.getByTestId("open-review");
    expect(reviewLink.tagName).toBe("A");
    expect(reviewLink).toHaveAttribute("href", "/student/results/sess-view-99/review");
    expect(reviewLink).toHaveTextContent("Xem giải thích chi tiết đáp án");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
