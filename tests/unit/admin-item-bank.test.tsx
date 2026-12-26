import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminItemBank } from "@/features/admin-item-batches/admin-item-bank";

const useQueryMock = vi.fn();
const apiRequestMock = vi.fn();

vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: unknown) => useQueryMock(opts),
}));

vi.mock("@/lib/api/client", () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

describe("AdminItemBank", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    useQueryMock.mockReset();
    useQueryMock.mockReturnValue({
      isLoading: false,
      error: null,
      data: {
        data: [
          {
            id: "11111111-2222-4333-8444-555555555555",
            content: "Example question",
            status: "FINAL_APPROVED",
            skill: "GRAMMAR",
            cefrTarget: "B1",
            irtB: 0.5,
            options: { A: "one", B: "two", C: "three", D: "four" },
            correctAnswer: "A",
          },
        ],
        total: 1,
      },
    });
  });

  it("ADM-M1: hiển thị nguyên dữ liệu server trả về (không lọc lại ở client theo content/id/skill)", () => {
    render(<AdminItemBank />);
    expect(screen.getByText("Example question")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Ngữ pháp" })).toBeInTheDocument();

    // Khi tìm theo topicTag, BE có thể trả câu mà content/id không chứa từ khóa: FE phải giữ nguyên.
    fireEvent.change(screen.getByLabelText("Tìm theo nội dung hoặc mã câu"), {
      target: { value: "conditionals" },
    });
    expect(screen.getByText("Example question")).toBeInTheDocument();

    const latestCall = useQueryMock.mock.calls.at(-1)?.[0] as {
      queryKey: unknown[];
      queryFn: (ctx: { signal?: AbortSignal }) => unknown;
    };
    expect(latestCall.queryKey).toEqual([
      "admin-bank-items",
      "FINAL_APPROVED",
      "",
      "",
      "conditionals",
      1,
    ]);
    void latestCall.queryFn({});
    expect(apiRequestMock).toHaveBeenCalledWith("/items", {
      query: {
        status: "FINAL_APPROVED",
        skill: undefined,
        cefr: undefined,
        q: "conditionals",
        page: 1,
        limit: 20,
      },
      signal: undefined,
    });
  });

  it("gửi bộ lọc kỹ năng/CEFR/trạng thái và UUID lên server, mở chi tiết câu", () => {
    const uuid = "11111111-2222-4333-8444-555555555555";
    render(<AdminItemBank />);

    fireEvent.change(screen.getByLabelText("Kỹ năng"), { target: { value: "VOCABULARY" } });
    fireEvent.change(screen.getByLabelText("CEFR"), { target: { value: "B2" } });
    fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "DRAFT" } });
    fireEvent.change(screen.getByLabelText("Tìm theo nội dung hoặc mã câu"), {
      target: { value: `  ${uuid}  ` },
    });

    const latestCall = useQueryMock.mock.calls.at(-1)?.[0] as {
      queryKey: unknown[];
      queryFn: (ctx: { signal?: AbortSignal }) => unknown;
    };
    expect(latestCall.queryKey).toEqual(["admin-bank-items", "DRAFT", "VOCABULARY", "B2", uuid, 1]);
    void latestCall.queryFn({});
    expect(apiRequestMock).toHaveBeenCalledWith("/items", {
      query: {
        status: "DRAFT",
        skill: "VOCABULARY",
        cefr: "B2",
        q: uuid,
        page: 1,
        limit: 20,
      },
      signal: undefined,
    });

    fireEvent.click(screen.getByRole("button", { name: "Xem" }));
    expect(screen.getByRole("region", { name: "Chi tiết câu hỏi" })).toHaveTextContent(
      "A. one — Đáp án",
    );
  });
});
